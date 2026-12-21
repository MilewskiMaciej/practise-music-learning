from django.db import models
from django.contrib.auth.models import User
import uuid


class UserProfile(models.Model):
    ROLE_CHOICES = [
        ('student', 'Student'),
        ('teacher', 'Nauczyciel'),
    ]
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='student')
    assigned_teacher = models.OneToOneField(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_student_profile',
    )
    is_logged_in = models.BooleanField(default=False)
    is_idle = models.BooleanField(default=False)
    last_seen = models.DateTimeField(null=True, blank=True)
    last_activity = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.user.username} ({self.role})"


class StudyMaterial(models.Model):
    title = models.CharField(max_length=200)
    category = models.CharField(max_length=100, blank=True, default="Ogólne", db_index=True)
    description = models.CharField(max_length=500, blank=True, default="")
    file = models.FileField(upload_to='materials/', blank=True, null=True)
    file_data = models.BinaryField(null=True, blank=True)
    file_name = models.CharField(max_length=255, blank=True, default="")
    file_size = models.PositiveIntegerField(default=0)
    uploaded_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='uploaded_materials')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} ({self.uploaded_by.username})"


class ConsultationBooking(models.Model):
    teacher = models.ForeignKey(User, on_delete=models.CASCADE, related_name='teacher_consultations')
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='student_consultations')
    date = models.DateField(db_index=True)
    time_slot = models.CharField(max_length=10)
    topic = models.CharField(max_length=200, blank=True, default="")
    is_cancelled = models.BooleanField(default=False)
    cancel_reason = models.CharField(max_length=500, blank=True, default="")
    cancelled_by = models.CharField(max_length=150, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['date', 'time_slot']
        constraints = [
            models.UniqueConstraint(
                fields=['teacher', 'date', 'time_slot'],
                condition=models.Q(is_cancelled=False),
                name='unique_active_consultation_slot',
            )
        ]

    def __str__(self):
        return f"{self.date} {self.time_slot} - {self.student.username} z {self.teacher.username}"


class DirectMessage(models.Model):
    sender = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sent_messages')
    recipient = models.ForeignKey(User, on_delete=models.CASCADE, related_name='received_messages')
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"{self.sender.username} -> {self.recipient.username}: {self.content[:30]}"


class CallSession(models.Model):
    call_id = models.CharField(max_length=64, unique=True, db_index=True)
    caller = models.ForeignKey(User, on_delete=models.CASCADE, related_name='outgoing_calls')
    callee = models.ForeignKey(User, on_delete=models.CASCADE, related_name='incoming_calls')
    call_type = models.CharField(max_length=16, default='audio')
    status = models.CharField(max_length=16, default='ringing')
    offer = models.JSONField(null=True, blank=True)
    answer = models.JSONField(null=True, blank=True)
    caller_candidates = models.JSONField(default=list, blank=True)
    callee_candidates = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return f"Call {self.call_id} ({self.caller.username} -> {self.callee.username}, {self.status})"






class JamRoom(models.Model):
    """
    WebRTC Signaling room for real-time collaborative piano jam sessions.
    Stores session descriptions (SDP offers/answers) and ICE candidate signals.
    """
    room_code = models.CharField(max_length=32, unique=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    host_name = models.CharField(max_length=64, default="Host Pianist")
    guest_name = models.CharField(max_length=64, blank=True, default="")
    
    # WebRTC SDP payloads
    host_offer = models.JSONField(null=True, blank=True)
    guest_answer = models.JSONField(null=True, blank=True)
    
    # ICE candidates lists
    host_candidates = models.JSONField(default=list, blank=True)
    guest_candidates = models.JSONField(default=list, blank=True)
    
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return f"JamRoom {self.room_code} (Active: {self.is_active})"


class PerformanceRecording(models.Model):
    """
    Stores recorded piano performances with full timestamped note events,
    dynamics (velocity), duration, and synth parameters.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=120, default="Untitled Melody")
    performer = models.CharField(max_length=80, default="Anonymous Pianist")
    preset_name = models.CharField(max_length=60, default="Concert Grand")
    tempo = models.IntegerField(default=120)
    duration_seconds = models.FloatField(default=0.0)
    
    # Timestamped note sequence: [{"note": "C4", "time": 0.2, "duration": 0.45, "velocity": 0.85}, ...]
    notes_data = models.JSONField(default=list)
    
    total_notes = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if self.notes_data and isinstance(self.notes_data, list):
            self.total_notes = len(self.notes_data)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.title} by {self.performer} ({self.total_notes} notes)"


class SynthPreset(models.Model):
    """
    Synthesizer sound presets (Acoustic, Electric Rhodes, FM Synth, 80s Poly, etc.)
    with ADSR envelope and effect chain values.
    """
    name = models.CharField(max_length=80, unique=True)
    description = models.CharField(max_length=200, blank=True, default="")
    synth_type = models.CharField(max_length=40, default="PolySynth")  # PolySynth, AMSynth, FMSynth, DuoSynth
    oscillator_type = models.CharField(max_length=40, default="triangle")
    
    # ADSR Envelope
    attack = models.FloatField(default=0.005)
    decay = models.FloatField(default=1.2)
    sustain = models.FloatField(default=0.3)
    release = models.FloatField(default=1.4)
    
    # Filter & Effects Rack
    filter_cutoff = models.FloatField(default=4000.0)
    reverb_wet = models.FloatField(default=0.35)
    chorus_wet = models.FloatField(default=0.15)
    distortion_wet = models.FloatField(default=0.0)
    volume = models.FloatField(default=-4.0)
    
    is_builtin = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-is_builtin', 'name']

    def __str__(self):
        return f"{self.name} ({self.synth_type})"

