from django.contrib.auth.models import User
from rest_framework import serializers
from .models import JamRoom, PerformanceRecording, SynthPreset


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'email', 'date_joined']


class JamRoomSerializer(serializers.ModelSerializer):
    class Meta:
        model = JamRoom
        fields = '__all__'


class PerformanceRecordingSerializer(serializers.ModelSerializer):
    class Meta:
        model = PerformanceRecording
        fields = '__all__'


class SynthPresetSerializer(serializers.ModelSerializer):
    class Meta:
        model = SynthPreset
        fields = '__all__'

