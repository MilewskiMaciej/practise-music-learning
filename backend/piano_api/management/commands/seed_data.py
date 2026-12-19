from django.core.management.base import BaseCommand
from piano_api.models import SynthPreset, PerformanceRecording

class Command(BaseCommand):
    help = 'Seed initial synth presets and sample recordings'

    def handle(self, *args, **options):
        # Presets
        presets_data = [
            {
                "name": "Concert Grand",
                "description": "Warm, resonant acoustic grand piano with natural decay",
                "synth_type": "PolySynth",
                "oscillator_type": "triangle",
                "attack": 0.005,
                "decay": 1.4,
                "sustain": 0.25,
                "release": 1.2,
                "filter_cutoff": 4200.0,
                "reverb_wet": 0.35,
                "chorus_wet": 0.08,
                "distortion_wet": 0.0,
                "volume": -4.0,
                "is_builtin": True
            },
            {
                "name": "Electric Rhodes",
                "description": "Soulful 70s vintage electric piano with subtle chorus",
                "synth_type": "FMSynth",
                "oscillator_type": "sine",
                "attack": 0.01,
                "decay": 1.8,
                "sustain": 0.4,
                "release": 1.5,
                "filter_cutoff": 2800.0,
                "reverb_wet": 0.4,
                "chorus_wet": 0.35,
                "distortion_wet": 0.05,
                "volume": -3.0,
                "is_builtin": True
            },
            {
                "name": "80s Analog Poly",
                "description": "Lush vintage synthesizer with wide saw chorus",
                "synth_type": "PolySynth",
                "oscillator_type": "sawtooth",
                "attack": 0.04,
                "decay": 0.8,
                "sustain": 0.7,
                "release": 2.0,
                "filter_cutoff": 3200.0,
                "reverb_wet": 0.5,
                "chorus_wet": 0.45,
                "distortion_wet": 0.02,
                "volume": -5.0,
                "is_builtin": True
            },
            {
                "name": "Celestial Pluck",
                "description": "Bright percussive key pluck with cathedral shimmer reverb",
                "synth_type": "AMSynth",
                "oscillator_type": "square",
                "attack": 0.001,
                "decay": 0.6,
                "sustain": 0.1,
                "release": 0.8,
                "filter_cutoff": 5000.0,
                "reverb_wet": 0.65,
                "chorus_wet": 0.2,
                "distortion_wet": 0.0,
                "volume": -4.0,
                "is_builtin": True
            },
            {
                "name": "Deep Organ",
                "description": "Classic rotary jazz tonewheel organ",
                "synth_type": "PolySynth",
                "oscillator_type": "sine",
                "attack": 0.01,
                "decay": 0.2,
                "sustain": 0.95,
                "release": 0.2,
                "filter_cutoff": 6000.0,
                "reverb_wet": 0.3,
                "chorus_wet": 0.5,
                "distortion_wet": 0.08,
                "volume": -5.0,
                "is_builtin": True
            }
        ]

        for p in presets_data:
            obj, created = SynthPreset.objects.update_or_create(
                name=p["name"],
                defaults=p
            )
            if created:
                self.stdout.write(self.style.SUCCESS(f"Created preset: {obj.name}"))

        # Sample Demo Melody: Chopin Prelude in E Minor theme / Ode to Joy
        sample_notes = [
            {"note": "E4", "time": 0.0, "duration": 0.4, "velocity": 0.8},
            {"note": "E4", "time": 0.5, "duration": 0.4, "velocity": 0.8},
            {"note": "F4", "time": 1.0, "duration": 0.4, "velocity": 0.85},
            {"note": "G4", "time": 1.5, "duration": 0.4, "velocity": 0.9},
            {"note": "G4", "time": 2.0, "duration": 0.4, "velocity": 0.9},
            {"note": "F4", "time": 2.5, "duration": 0.4, "velocity": 0.85},
            {"note": "E4", "time": 3.0, "duration": 0.4, "velocity": 0.8},
            {"note": "D4", "time": 3.5, "duration": 0.4, "velocity": 0.75},
            {"note": "C4", "time": 4.0, "duration": 0.4, "velocity": 0.85},
            {"note": "C4", "time": 4.5, "duration": 0.4, "velocity": 0.85},
            {"note": "D4", "time": 5.0, "duration": 0.4, "velocity": 0.8},
            {"note": "E4", "time": 5.5, "duration": 0.6, "velocity": 0.9},
            {"note": "E4", "time": 6.3, "duration": 0.25, "velocity": 0.7},
            {"note": "D4", "time": 6.7, "duration": 0.7, "velocity": 0.75},
        ]
        
        if not PerformanceRecording.objects.filter(title="Ode to Joy (Demo)").exists():
            PerformanceRecording.objects.create(
                title="Ode to Joy (Demo)",
                performer="Ludwig van Beethoven",
                preset_name="Concert Grand",
                tempo=110,
                duration_seconds=7.5,
                notes_data=sample_notes,
                total_notes=len(sample_notes)
            )
            self.stdout.write(self.style.SUCCESS("Created demo recording: Ode to Joy"))

        self.stdout.write(self.style.SUCCESS("Seeding complete!"))

