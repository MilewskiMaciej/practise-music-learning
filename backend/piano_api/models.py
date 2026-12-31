from django.db import models
from django.contrib.auth.models import User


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
    is_completed = models.BooleanField(default=False)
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
    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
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
    student_active_notes = models.JSONField(default=list, blank=True)
    student_base_octave = models.IntegerField(default=3)
    teacher_active_notes = models.JSONField(default=list, blank=True)
    teacher_base_octave = models.IntegerField(default=3)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return f"Call {self.call_id} ({self.caller.username} -> {self.callee.username}, {self.status})"

