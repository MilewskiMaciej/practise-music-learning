import os
import random
import string
import json
import time
import uuid
from urllib.parse import quote
from datetime import date as dt_date, datetime as dt_datetime, timedelta
from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from django.http import JsonResponse, HttpResponse, FileResponse
from django.db.models import Q
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.clickjacking import xframe_options_exempt
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.views import APIView
from rest_framework.response import Response
from .models import UserProfile, StudyMaterial, ConsultationBooking, DirectMessage, CallSession


ONLINE_HEARTBEAT_TTL_SECONDS = 45
IDLE_ACTIVITY_TTL_SECONDS = 90


def get_activity_status(profile):
    if not profile or not profile.is_logged_in or not profile.last_seen:
        return 'offline'
    now = timezone.now()
    if (now - profile.last_seen).total_seconds() > ONLINE_HEARTBEAT_TTL_SECONDS:
        return 'offline'
    if profile.is_idle:
        return 'away'
    if profile.last_activity and (now - profile.last_activity).total_seconds() > IDLE_ACTIVITY_TTL_SECONDS:
        return 'away'
    return 'online'


def get_user_activity_status(user):
    if not user:
        return 'offline'
    try:
        profile = user.profile
    except UserProfile.DoesNotExist:
        profile = None
    return get_activity_status(profile)


class RegisterView(APIView):
    authentication_classes = []

    def post(self, request):
        username = (request.data.get('username') or '').strip()
        first_name = (request.data.get('first_name') or '').strip()
        last_name = (request.data.get('last_name') or '').strip()
        email = (request.data.get('email') or '').strip()
        password = request.data.get('password') or ''
        role = (request.data.get('role') or 'student').strip().lower()
        if role not in ('student', 'teacher'):
            role = 'student'

        if not first_name or not last_name:
            return Response(
                {'error': 'Imię i nazwisko są wymagane.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not username or not password:
            return Response(
                {'error': 'Nazwa użytkownika oraz hasło są wymagane.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if len(username) < 3:
            return Response(
                {'error': 'Nazwa użytkownika musi mieć co najmniej 3 znaki.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        password_errors = []
        if len(password) < 8:
            password_errors.append('co najmniej 8 znaków')
        if not any(c.isupper() for c in password):
            password_errors.append('wielką literę')
        if not any(c.islower() for c in password):
            password_errors.append('małą literę')
        if not any(c.isdigit() for c in password):
            password_errors.append('cyfrę')
        if not any(not c.isalnum() and not c.isspace() for c in password):
            password_errors.append('znak specjalny')

        if password_errors:
            return Response(
                {'error': f"Hasło musi zawierać: {', '.join(password_errors)}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if User.objects.filter(username__iexact=username).exists():
            return Response(
                {'error': 'Użytkownik o takiej nazwie już istnieje.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if email and User.objects.filter(email__iexact=email).exists():
            return Response(
                {'error': 'Ten adres e-mail jest już przypisany do innego konta.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user = User.objects.create_user(
                username=username,
                email=email,
                password=password,
                first_name=first_name,
                last_name=last_name,
            )
        except IntegrityError:
            return Response(
                {'error': 'Użytkownik o takiej nazwie już istnieje.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        now = timezone.now()
        UserProfile.objects.create(
            user=user,
            role=role,
            is_logged_in=True,
            is_idle=False,
            last_seen=now,
            last_activity=now,
        )

        return Response(
            {
                'message': 'Konto zostało utworzone pomyślnie.',
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'first_name': user.first_name,
                    'last_name': user.last_name,
                    'email': user.email,
                    'role': role,
                    'assigned_teacher_id': None,
                },
            },
            status=status.HTTP_201_CREATED,
        )


class CheckUsernameView(APIView):
    authentication_classes = []

    def get(self, request):
        username = (request.query_params.get('username') or '').strip()
        if len(username) < 3:
            return Response(
                {
                    'available': False,
                    'reason': 'too_short',
                    'message': 'Nazwa użytkownika musi mieć co najmniej 3 znaki.',
                },
                status=status.HTTP_200_OK,
            )
        exists = User.objects.filter(username__iexact=username).exists()
        if exists:
            return Response(
                {
                    'available': False,
                    'reason': 'taken',
                    'message': 'Ta nazwa użytkownika jest już zajęta.',
                },
                status=status.HTTP_200_OK,
            )
        return Response(
            {
                'available': True,
                'reason': 'ok',
                'message': 'Nazwa użytkownika jest dostępna.',
            },
            status=status.HTTP_200_OK,
        )


class LoginView(APIView):
    authentication_classes = []

    def post(self, request):
        identifier = (request.data.get('username') or '').strip()
        password = request.data.get('password') or ''

        if not identifier or not password:
            return Response(
                {'error': 'Podaj nazwę użytkownika oraz hasło.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = authenticate(username=identifier, password=password)
        if user is None and '@' in identifier:
            matched_user = User.objects.filter(email__iexact=identifier).first()
            if matched_user:
                user = authenticate(username=matched_user.username, password=password)

        if user is None:
            return Response(
                {'error': 'Nieprawidłowa nazwa użytkownika lub hasło.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        profile, _ = UserProfile.objects.get_or_create(user=user, defaults={'role': 'student'})
        role = profile.role
        now = timezone.now()
        profile.is_logged_in = True
        profile.is_idle = False
        profile.last_seen = now
        profile.last_activity = now
        profile.save(update_fields=['is_logged_in', 'is_idle', 'last_seen', 'last_activity'])

        return Response(
            {
                'message': 'Zalogowano pomyślnie.',
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'first_name': user.first_name,
                    'last_name': user.last_name,
                    'email': user.email,
                    'role': role,
                    'assigned_teacher_id': profile.assigned_teacher_id if profile else None,
                },
            },
            status=status.HTTP_200_OK,
        )


class LogoutView(APIView):
    authentication_classes = []

    def post(self, request):
        user_id = request.data.get('user_id')
        if user_id:
            UserProfile.objects.filter(user_id=user_id).update(
                is_logged_in=False,
                is_idle=False,
            )
        return Response({'message': 'Wylogowano.'}, status=status.HTTP_200_OK)


class HeartbeatView(APIView):
    authentication_classes = []

    def post(self, request):
        data = request.data
        if not isinstance(data, dict):
            try:
                data = json.loads(request.body.decode('utf-8'))
            except Exception:
                data = {}

        user_id = data.get('user_id')
        if not user_id:
            return Response({'activity_status': 'offline'}, status=status.HTTP_200_OK)

        profile = UserProfile.objects.filter(user_id=user_id).first()
        if not profile:
            return Response({'activity_status': 'offline'}, status=status.HTTP_200_OK)

        is_leaving = bool(data.get('is_leaving', False))
        if is_leaving:
            profile.is_logged_in = False
            profile.is_idle = False
            profile.save(update_fields=['is_logged_in', 'is_idle'])
            return Response({'activity_status': 'offline'}, status=status.HTTP_200_OK)

        is_active = bool(data.get('is_active', True))
        now = timezone.now()
        profile.is_logged_in = True
        profile.last_seen = now
        profile.is_idle = not is_active
        update_fields = ['is_logged_in', 'last_seen', 'is_idle']
        if is_active:
            profile.last_activity = now
            update_fields.append('last_activity')
        profile.save(update_fields=update_fields)
        return Response({'activity_status': get_activity_status(profile)}, status=status.HTTP_200_OK)


class DeleteAccountView(APIView):
    authentication_classes = []

    def post(self, request):
        user_id = request.data.get('user_id')
        username = (request.data.get('username') or '').strip()
        password = request.data.get('password') or ''

        if not password:
            return Response(
                {'error': 'Podaj hasło, aby potwierdzić usunięcie konta.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = None
        if user_id:
            user = User.objects.filter(id=user_id).first()
        if user is None and username:
            user = User.objects.filter(username__iexact=username).first()

        if user is None:
            return Response(
                {'error': 'Nie znaleziono konta użytkownika.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not user.check_password(password):
            return Response(
                {'error': 'Nieprawidłowe hasło. Konto nie zostało usunięte.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        user.delete()
        return Response(
            {'message': 'Konto zostało trwale usunięte.'},
            status=status.HTTP_200_OK,
        )


def _get_material_media_info(filename):
    lower = (filename or '').lower()
    if lower.endswith('.mp4'):
        return ('video', 'video/mp4', 'material.mp4')
    return ('pdf', 'application/pdf', 'material.pdf')


def serialize_material(material):
    filename = material.file_name or (os.path.basename(material.file.name) if material.file else '')
    file_size = material.file_size or 0
    if not file_size and material.file:
        try:
            file_size = material.file.size
        except Exception:
            file_size = 0
    file_type, content_type, _ = _get_material_media_info(filename)
    uploader_full_name = f"{material.uploaded_by.first_name} {material.uploaded_by.last_name}".strip()
    return {
        'id': material.id,
        'title': material.title,
        'category': material.category or 'Ogólne',
        'description': material.description,
        'filename': filename,
        'file_type': file_type,
        'content_type': content_type,
        'file_size': file_size,
        'uploaded_by': uploader_full_name or material.uploaded_by.username,
        'uploaded_by_username': material.uploaded_by.username,
        'uploaded_by_id': material.uploaded_by.id,
        'created_at': material.created_at.isoformat(),
        'view_url': f'/api/materials/{material.id}/view/',
        'download_url': f'/api/materials/{material.id}/download/',
    }


def _build_pdf_disposition(disposition_type, filename):
    safe_name = (filename or 'material.pdf').replace('"', '').replace('\r', '').replace('\n', '')
    ascii_fallback = safe_name.encode('ascii', 'ignore').decode('ascii').strip() or 'material.pdf'
    encoded = quote(safe_name)
    return f'{disposition_type}; filename="{ascii_fallback}"; filename*=UTF-8\'\'{encoded}'


class StudyMaterialListCreateView(APIView):
    authentication_classes = []
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        category_query = (request.query_params.get('category') or '').strip()
        materials = StudyMaterial.objects.select_related('uploaded_by').defer('file_data').all()
        if category_query:
            materials = materials.filter(category__icontains=category_query)
        return Response([serialize_material(m) for m in materials], status=status.HTTP_200_OK)

    def post(self, request):
        user_id = request.data.get('user_id')
        username = (request.data.get('username') or '').strip()
        title = (request.data.get('title') or '').strip()
        category = (request.data.get('category') or '').strip() or 'Ogólne'
        description = (request.data.get('description') or '').strip()
        uploaded_file = request.FILES.get('file')

        user = None
        if user_id:
            user = User.objects.filter(id=user_id).first()
        if user is None and username:
            user = User.objects.filter(username__iexact=username).first()

        if user is None:
            return Response(
                {'error': 'Nie znaleziono konta użytkownika.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        profile = UserProfile.objects.filter(user=user).first()
        role = profile.role if profile else 'student'
        if role != 'teacher':
            return Response(
                {'error': 'Tylko użytkownik z rolą nauczyciela może dodawać materiały.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not uploaded_file:
            return Response(
                {'error': 'Proszę wybrać plik PDF lub wideo MP4 do przesłania.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        lower_name = uploaded_file.name.lower()
        if not (lower_name.endswith('.pdf') or lower_name.endswith('.mp4')):
            return Response(
                {'error': 'Dozwolone są wyłącznie pliki PDF (.pdf) oraz wideo MP4 (.mp4).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        is_video = lower_name.endswith('.mp4')
        max_bytes = (50 if is_video else 20) * 1024 * 1024
        if uploaded_file.size > max_bytes:
            limit_mb = 50 if is_video else 20
            return Response(
                {'error': f'Plik jest za duży (maksymalnie {limit_mb} MB).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not title:
            title = os.path.splitext(uploaded_file.name)[0]

        raw_bytes = uploaded_file.read()
        filename = os.path.basename(uploaded_file.name)

        material = StudyMaterial.objects.create(
            title=title,
            category=category,
            description=description,
            file_data=raw_bytes,
            file_name=filename,
            file_size=len(raw_bytes),
            uploaded_by=user,
        )

        return Response(
            {
                'message': 'Materiał został pomyślnie przesłany.',
                'material': serialize_material(material),
            },
            status=status.HTTP_201_CREATED,
        )


class StudyMaterialDetailView(APIView):
    authentication_classes = []

    def delete(self, request, pk):
        material = get_object_or_404(StudyMaterial.objects.defer('file_data'), pk=pk)
        if material.file:
            material.file.delete(save=False)
        material.delete()
        return Response({'message': 'Materiał został usunięty.'}, status=status.HTTP_200_OK)


@method_decorator(xframe_options_exempt, name='dispatch')
class StudyMaterialFileView(APIView):
    authentication_classes = []

    def get(self, request, pk):
        material = get_object_or_404(StudyMaterial, pk=pk)
        raw_filename = material.file_name or (os.path.basename(material.file.name) if material.file else '')
        _, content_type, fallback_name = _get_material_media_info(raw_filename)
        filename = raw_filename or fallback_name

        if material.file_data:
            raw_bytes = bytes(material.file_data)
            total_len = len(raw_bytes)
            range_header = (request.META.get('HTTP_RANGE') or '').strip()
            if range_header.startswith('bytes='):
                range_spec = range_header[6:].split(',')[0].strip()
                parts = range_spec.split('-', 1)
                try:
                    start = int(parts[0]) if parts[0] else 0
                    end = int(parts[1]) if len(parts) > 1 and parts[1] else total_len - 1
                except ValueError:
                    start, end = 0, total_len - 1
                start = max(0, min(start, total_len - 1)) if total_len > 0 else 0
                end = max(start, min(end, total_len - 1)) if total_len > 0 else 0
                chunk = raw_bytes[start:end + 1]
                response = HttpResponse(chunk, status=206, content_type=content_type)
                response['Content-Length'] = str(len(chunk))
                response['Content-Range'] = f'bytes {start}-{end}/{total_len}'
            else:
                response = HttpResponse(raw_bytes, content_type=content_type)
                response['Content-Length'] = str(total_len)
            response['Accept-Ranges'] = 'bytes'
        elif material.file and os.path.exists(material.file.path):
            response = FileResponse(open(material.file.path, 'rb'), content_type=content_type)
        else:
            return Response({'error': 'Plik nie istnieje na serwerze.'}, status=status.HTTP_404_NOT_FOUND)

        response['Content-Disposition'] = _build_pdf_disposition('inline', filename)
        response['Content-Security-Policy'] = (
            "frame-ancestors 'self' https://*.onrender.com https://milewskimaciej.github.io http://localhost:5173"
        )
        return response


class StudyMaterialDownloadView(APIView):
    authentication_classes = []

    def get(self, request, pk):
        material = get_object_or_404(StudyMaterial, pk=pk)
        raw_filename = material.file_name or (os.path.basename(material.file.name) if material.file else '')
        _, content_type, fallback_name = _get_material_media_info(raw_filename)
        filename = raw_filename or fallback_name

        if material.file_data:
            raw_bytes = bytes(material.file_data)
            response = HttpResponse(raw_bytes, content_type=content_type)
            response['Content-Length'] = str(len(raw_bytes))
            response['Content-Disposition'] = _build_pdf_disposition('attachment', filename)
            return response

        if material.file and os.path.exists(material.file.path):
            return FileResponse(
                open(material.file.path, 'rb'),
                as_attachment=True,
                filename=filename,
                content_type=content_type,
            )

        return Response({'error': 'Plik nie istnieje na serwerze.'}, status=status.HTTP_404_NOT_FOUND)


def serialize_consultation(booking):
    teacher_full_name = f"{booking.teacher.first_name} {booking.teacher.last_name}".strip()
    student_full_name = f"{booking.student.first_name} {booking.student.last_name}".strip()
    return {
        'id': booking.id,
        'teacher_id': booking.teacher.id,
        'teacher_name': teacher_full_name or booking.teacher.username,
        'teacher_status': get_user_activity_status(booking.teacher),
        'student_id': booking.student.id,
        'student_name': student_full_name or booking.student.username,
        'student_status': get_user_activity_status(booking.student),
        'date': booking.date.isoformat() if hasattr(booking.date, 'isoformat') else str(booking.date),
        'time_slot': booking.time_slot,
        'topic': booking.topic,
        'is_completed': booking.is_completed,
        'is_cancelled': booking.is_cancelled,
        'cancel_reason': booking.cancel_reason,
        'cancelled_by': booking.cancelled_by,
        'created_at': booking.created_at.isoformat() if hasattr(booking.created_at, 'isoformat') else str(booking.created_at),
    }


def _serialize_person(user, profile=None):
    full_name = f"{user.first_name} {user.last_name}".strip()
    activity_status = get_activity_status(profile) if profile is not None else get_user_activity_status(user)
    return {
        'id': user.id,
        'username': user.username,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'display_name': full_name or user.username,
        'email': user.email,
        'activity_status': activity_status,
    }


class TeacherListView(APIView):
    authentication_classes = []

    def get(self, request):
        student_id_param = (request.query_params.get('student_id') or '').strip()
        try:
            student_id = int(student_id_param) if student_id_param else None
        except ValueError:
            student_id = None

        profiles = UserProfile.objects.filter(role='teacher').select_related('user').order_by('user__username')
        assigned_map = {
            sp.assigned_teacher_id: sp.user
            for sp in UserProfile.objects.filter(
                role='student',
                assigned_teacher__isnull=False,
            ).select_related('user')
        }

        teachers = []
        for p in profiles:
            assigned_student = assigned_map.get(p.user.id)
            is_assigned = assigned_student is not None
            is_assigned_to_me = bool(student_id and assigned_student and assigned_student.id == student_id)
            teachers.append({
                **_serialize_person(p.user, profile=p),
                'is_assigned': is_assigned,
                'is_assigned_to_me': is_assigned_to_me,
                'is_taken_by_other': is_assigned and not is_assigned_to_me,
                'assigned_student_id': assigned_student.id if assigned_student else None,
            })
        return Response(teachers, status=status.HTTP_200_OK)


class AssignTeacherView(APIView):
    authentication_classes = []

    def post(self, request):
        student_id = request.data.get('student_id')
        teacher_id = request.data.get('teacher_id')

        if not student_id or not teacher_id:
            return Response(
                {'error': 'Wymagane jest podanie studenta oraz nauczyciela.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        student = User.objects.filter(id=student_id).first()
        teacher = User.objects.filter(id=teacher_id).first()
        if not student or not teacher:
            return Response(
                {'error': 'Nie znaleziono wskazanego użytkownika.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        student_profile, _ = UserProfile.objects.get_or_create(user=student, defaults={'role': 'student'})
        teacher_profile = UserProfile.objects.filter(user=teacher).first()

        if student_profile.role != 'student':
            return Response(
                {'error': 'Tylko student może wybrać przypisanego nauczyciela.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not teacher_profile or teacher_profile.role != 'teacher':
            return Response(
                {'error': 'Wybrany użytkownik nie ma roli nauczyciela.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if student_profile.assigned_teacher_id == teacher.id:
            return Response(
                {
                    'message': 'Ten nauczyciel jest już do Ciebie przypisany.',
                    'assigned_teacher': _serialize_person(teacher),
                },
                status=status.HTTP_200_OK,
            )

        if student_profile.assigned_teacher_id is not None:
            return Response(
                {'error': 'Masz już przypisanego nauczyciela. Jeden student może mieć tylko jednego nauczyciela.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        already_taken = UserProfile.objects.filter(assigned_teacher=teacher).exclude(user=student).exists()
        if already_taken:
            return Response(
                {'error': 'Ten nauczyciel jest już zajęty przez innego studenta.'},
                status=status.HTTP_409_CONFLICT,
            )

        try:
            student_profile.assigned_teacher = teacher
            student_profile.save(update_fields=['assigned_teacher'])
        except IntegrityError:
            return Response(
                {'error': 'Ten nauczyciel jest już zajęty przez innego studenta.'},
                status=status.HTTP_409_CONFLICT,
            )

        return Response(
            {
                'message': 'Nauczyciel został pomyślnie przypisany.',
                'assigned_teacher': _serialize_person(teacher),
            },
            status=status.HTTP_200_OK,
        )


class UserAssignmentView(APIView):
    authentication_classes = []

    def get(self, request):
        user_id = (request.query_params.get('user_id') or '').strip()
        if not user_id:
            return Response({'assigned_teacher': None, 'assigned_student': None}, status=status.HTTP_200_OK)

        user = User.objects.filter(id=user_id).first()
        if not user:
            return Response({'assigned_teacher': None, 'assigned_student': None}, status=status.HTTP_200_OK)

        profile = UserProfile.objects.select_related('assigned_teacher').filter(user=user).first()
        role = profile.role if profile else 'student'

        if role == 'teacher':
            student_profile = (
                UserProfile.objects.select_related('user')
                .filter(role='student', assigned_teacher=user)
                .first()
            )
            return Response(
                {
                    'assigned_teacher': None,
                    'assigned_student': _serialize_person(student_profile.user) if student_profile else None,
                },
                status=status.HTTP_200_OK,
            )

        assigned_teacher = profile.assigned_teacher if profile and profile.assigned_teacher else None
        return Response(
            {
                'assigned_teacher': _serialize_person(assigned_teacher) if assigned_teacher else None,
                'assigned_student': None,
            },
            status=status.HTTP_200_OK,
        )


class ConsultationListCreateView(APIView):
    authentication_classes = []

    def get(self, request):
        date_str = (request.query_params.get('date') or '').strip()
        teacher_id = (request.query_params.get('teacher_id') or '').strip()
        month_str = (request.query_params.get('month') or '').strip()

        qs = ConsultationBooking.objects.select_related(
            'teacher', 'teacher__profile', 'student', 'student__profile'
        ).all()
        if date_str:
            qs = qs.filter(date=date_str)
        if teacher_id:
            qs = qs.filter(teacher_id=teacher_id)
        if month_str and len(month_str) == 7 and '-' in month_str:
            year_s, month_s = month_str.split('-', 1)
            if year_s.isdigit() and month_s.isdigit():
                qs = qs.filter(date__year=int(year_s), date__month=int(month_s))

        return Response([serialize_consultation(b) for b in qs], status=status.HTTP_200_OK)

    def post(self, request):
        student_id = request.data.get('student_id')
        student_username = (request.data.get('student_username') or '').strip()
        teacher_id = request.data.get('teacher_id')
        date_str = (request.data.get('date') or '').strip()
        time_slot = (request.data.get('time_slot') or '').strip()
        topic = (request.data.get('topic') or '').strip()

        student = None
        if student_id:
            student = User.objects.filter(id=student_id).first()
        if student is None and student_username:
            student = User.objects.filter(username__iexact=student_username).first()

        if student is None:
            return Response(
                {'error': 'Musisz być zalogowany, aby zarezerwować konsultację.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        teacher = User.objects.filter(id=teacher_id).first() if teacher_id else None
        if teacher is None:
            return Response(
                {'error': 'Proszę wybrać nauczyciela.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        teacher_profile = UserProfile.objects.filter(user=teacher).first()
        if not teacher_profile or teacher_profile.role != 'teacher':
            return Response(
                {'error': 'Wybrany użytkownik nie ma roli nauczyciela.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        student_profile = UserProfile.objects.filter(user=student).first()
        if student_profile and student_profile.role == 'student':
            if student_profile.assigned_teacher_id and student_profile.assigned_teacher_id != teacher.id:
                return Response(
                    {'error': 'Możesz rezerwować konsultacje wyłącznie u swojego przypisanego nauczyciela.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if UserProfile.objects.filter(assigned_teacher=teacher).exclude(user=student).exists():
                return Response(
                    {'error': 'Ten nauczyciel jest już przypisany do innego studenta.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

        if not date_str or not time_slot:
            return Response(
                {'error': 'Wybierz datę oraz godzinę konsultacji.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            parsed_date = dt_date.fromisoformat(date_str)
        except ValueError:
            return Response(
                {'error': 'Nieprawidłowy format daty (wymagany RRRR-MM-DD).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            hour_s, minute_s = time_slot.split(':')
            slot_dt = dt_datetime(
                parsed_date.year,
                parsed_date.month,
                parsed_date.day,
                int(hour_s),
                int(minute_s),
            )
        except (ValueError, TypeError):
            return Response(
                {'error': 'Nieprawidłowy format godziny (wymagany HH:MM).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if slot_dt <= dt_datetime.now():
            return Response(
                {'error': 'Nie można zarezerwować terminu, który już minął.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if ConsultationBooking.objects.filter(
            teacher=teacher,
            date=parsed_date,
            time_slot=time_slot,
            is_cancelled=False,
        ).exists():
            return Response(
                {'error': 'Ten termin jest już zajęty u wybranego nauczyciela.'},
                status=status.HTTP_409_CONFLICT,
            )

        try:
            booking = ConsultationBooking.objects.create(
                teacher=teacher,
                student=student,
                date=parsed_date,
                time_slot=time_slot,
                topic=topic,
            )
        except Exception:
            return Response(
                {'error': 'Nie udało się zapisać rezerwacji. Sprawdź poprawność daty.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                'message': 'Konsultacja została pomyślnie zarezerwowana.',
                'booking': serialize_consultation(booking),
            },
            status=status.HTTP_201_CREATED,
        )


class ConsultationDetailView(APIView):
    authentication_classes = []

    def patch(self, request, pk):
        booking = get_object_or_404(ConsultationBooking, pk=pk)
        user_id = request.data.get('user_id')
        if not user_id or int(user_id) != booking.teacher_id:
            return Response(
                {'error': 'Tylko przypisany nauczyciel może oznaczyć konsultację jako wykonaną.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        booking.is_completed = bool(request.data.get('is_completed', False))
        booking.save(update_fields=['is_completed'])
        return Response(
            {
                'message': 'Status konsultacji został zaktualizowany.',
                'booking': serialize_consultation(booking),
            },
            status=status.HTTP_200_OK,
        )

    def delete(self, request, pk):
        booking = get_object_or_404(ConsultationBooking, pk=pk)
        reason = (request.data.get('reason') or '').strip()
        cancelled_by = (request.data.get('cancelled_by') or '').strip()
        booking.is_cancelled = True
        booking.cancel_reason = reason
        booking.cancelled_by = cancelled_by
        booking.save()
        return Response(
            {
                'message': 'Rezerwacja została odwołana.',
                'booking': serialize_consultation(booking),
            },
            status=status.HTTP_200_OK,
        )


TYPING_STATUS = {}
TYPING_TTL_SECONDS = 4.0


def serialize_message(msg):
    return {
        'id': msg.id,
        'sender_id': msg.sender.id,
        'sender_name': msg.sender.username,
        'sender_status': get_user_activity_status(msg.sender),
        'recipient_id': msg.recipient.id,
        'recipient_name': msg.recipient.username,
        'recipient_status': get_user_activity_status(msg.recipient),
        'content': msg.content,
        'is_read': msg.is_read,
        'read_at': msg.read_at.isoformat() if msg.read_at else None,
        'created_at': msg.created_at.isoformat() if hasattr(msg.created_at, 'isoformat') else str(msg.created_at),
    }


class DirectMessageListCreateView(APIView):
    authentication_classes = []

    def get(self, request):
        user_id = (request.query_params.get('user_id') or '').strip()
        peer_id = (request.query_params.get('peer_id') or '').strip()

        if not user_id:
            return Response([], status=status.HTTP_200_OK)

        qs = DirectMessage.objects.select_related(
            'sender', 'sender__profile', 'recipient', 'recipient__profile'
        ).filter(
            Q(sender_id=user_id) | Q(recipient_id=user_id)
        )
        if peer_id:
            qs = qs.filter(
                Q(sender_id=user_id, recipient_id=peer_id) |
                Q(sender_id=peer_id, recipient_id=user_id)
            )
        return Response([serialize_message(m) for m in qs], status=status.HTTP_200_OK)

    def post(self, request):
        sender_id = request.data.get('sender_id')
        recipient_id = request.data.get('recipient_id')
        content = (request.data.get('content') or '').strip()

        if not content:
            return Response(
                {'error': 'Treść wiadomości nie może być pusta.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        sender = User.objects.filter(id=sender_id).first() if sender_id else None
        recipient = User.objects.filter(id=recipient_id).first() if recipient_id else None

        if sender is None or recipient is None:
            return Response(
                {'error': 'Nie znaleziono nadawcy lub odbiorcy wiadomości.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        sender_profile = UserProfile.objects.filter(user=sender).first()
        if sender_profile and sender_profile.role == 'student':
            if sender_profile.assigned_teacher_id is None:
                return Response(
                    {'error': 'Najpierw wybierz swojego nauczyciela, aby wysłać wiadomość.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if sender_profile.assigned_teacher_id != recipient.id:
                return Response(
                    {'error': 'Możesz wysyłać wiadomości wyłącznie do przypisanego nauczyciela.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

        msg = DirectMessage.objects.create(
            sender=sender,
            recipient=recipient,
            content=content,
        )
        TYPING_STATUS.pop((sender.id, recipient.id), None)

        return Response(
            {
                'message': 'Wiadomość została wysłana.',
                'data': serialize_message(msg),
            },
            status=status.HTTP_201_CREATED,
        )


class MarkMessagesReadView(APIView):
    authentication_classes = []

    def post(self, request):
        reader_id = request.data.get('reader_id')
        sender_id = request.data.get('sender_id')
        if not reader_id or not sender_id:
            return Response({'updated': 0}, status=status.HTTP_200_OK)

        updated = DirectMessage.objects.filter(
            sender_id=sender_id,
            recipient_id=reader_id,
            is_read=False,
        ).update(is_read=True, read_at=timezone.now())
        return Response({'updated': updated}, status=status.HTTP_200_OK)


class TypingStatusView(APIView):
    authentication_classes = []

    def get(self, request):
        user_id = (request.query_params.get('user_id') or '').strip()
        peer_id = (request.query_params.get('peer_id') or '').strip()

        if not user_id.isdigit() or not peer_id.isdigit():
            return Response({'is_typing': False}, status=status.HTTP_200_OK)

        key = (int(peer_id), int(user_id))
        ts = TYPING_STATUS.get(key)
        now = time.time()
        if ts and (now - ts) < TYPING_TTL_SECONDS:
            return Response({'is_typing': True}, status=status.HTTP_200_OK)

        if ts:
            TYPING_STATUS.pop(key, None)
        return Response({'is_typing': False}, status=status.HTTP_200_OK)

    def post(self, request):
        sender_id = request.data.get('sender_id')
        recipient_id = request.data.get('recipient_id')
        is_typing = bool(request.data.get('is_typing', False))

        try:
            s_id = int(sender_id)
            r_id = int(recipient_id)
        except (TypeError, ValueError):
            return Response({'status': 'ignored'}, status=status.HTTP_200_OK)

        if is_typing:
            TYPING_STATUS[(s_id, r_id)] = time.time()
        else:
            TYPING_STATUS.pop((s_id, r_id), None)

        return Response({'status': 'ok'}, status=status.HTTP_200_OK)


def serialize_call(session):
    caller_full_name = f"{session.caller.first_name} {session.caller.last_name}".strip()
    callee_full_name = f"{session.callee.first_name} {session.callee.last_name}".strip()
    return {
        'call_id': session.call_id,
        'caller_id': session.caller.id,
        'caller_name': caller_full_name or session.caller.username,
        'callee_id': session.callee.id,
        'callee_name': callee_full_name or session.callee.username,
        'call_type': session.call_type,
        'status': session.status,
        'offer': session.offer,
        'answer': session.answer,
        'caller_candidates': session.caller_candidates or [],
        'callee_candidates': session.callee_candidates or [],
        'updated_at': session.updated_at.timestamp() if session.updated_at else time.time(),
    }


def prune_old_calls():
    now = timezone.now()
    CallSession.objects.filter(
        status='ringing',
        created_at__lt=now - timedelta(seconds=32),
    ).update(status='missed', updated_at=now)
    CallSession.objects.filter(
        status__in=['ended', 'rejected', 'missed'],
        updated_at__lt=now - timedelta(seconds=30),
    ).delete()
    CallSession.objects.filter(
        updated_at__lt=now - timedelta(hours=2),
    ).delete()


class StartCallView(APIView):
    authentication_classes = []

    def post(self, request):
        prune_old_calls()
        caller_id = request.data.get('caller_id')
        callee_id = request.data.get('callee_id')
        call_type = request.data.get('call_type', 'audio')
        offer = request.data.get('offer')

        if call_type not in ('audio', 'video'):
            call_type = 'audio'

        if not caller_id or not callee_id or not offer:
            return Response(
                {'error': 'Brak wymaganych danych do rozpoczęcia połączenia.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        caller = User.objects.filter(id=caller_id).first()
        callee = User.objects.filter(id=callee_id).first()
        if not caller or not callee:
            return Response(
                {'error': 'Nie znaleziono użytkownika.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        CallSession.objects.filter(
            status__in=['ringing', 'active']
        ).filter(
            Q(caller=caller) | Q(callee=caller) | Q(caller=callee) | Q(callee=callee)
        ).update(status='ended', updated_at=timezone.now())

        session = CallSession.objects.create(
            call_id=str(uuid.uuid4()),
            caller=caller,
            callee=callee,
            call_type=call_type,
            status='ringing',
            offer=offer,
            answer=None,
            caller_candidates=[],
            callee_candidates=[],
        )
        return Response(serialize_call(session), status=status.HTTP_201_CREATED)


class ActiveCallView(APIView):
    authentication_classes = []

    def get(self, request):
        prune_old_calls()
        user_id = (request.query_params.get('user_id') or '').strip()
        call_id = (request.query_params.get('call_id') or '').strip()

        if call_id:
            session = CallSession.objects.select_related('caller', 'callee').filter(call_id=call_id).first()
            return Response({'call': serialize_call(session) if session else None}, status=status.HTTP_200_OK)

        if not user_id.isdigit():
            return Response({'call': None}, status=status.HTTP_200_OK)

        uid = int(user_id)
        session = (
            CallSession.objects.select_related('caller', 'callee')
            .filter(status__in=['ringing', 'active'])
            .filter(Q(caller_id=uid) | Q(callee_id=uid))
            .order_by('-updated_at')
            .first()
        )
        return Response({'call': serialize_call(session) if session else None}, status=status.HTTP_200_OK)


class AnswerCallView(APIView):
    authentication_classes = []

    def post(self, request, call_id):
        answer = request.data.get('answer')
        if not answer:
            return Response({'error': 'Brak odpowiedzi SDP.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            session = CallSession.objects.select_for_update().select_related('caller', 'callee').filter(call_id=call_id).first()
            if not session:
                return Response({'error': 'Połączenie nie istnieje lub wygasło.'}, status=status.HTTP_404_NOT_FOUND)
            session.answer = answer
            session.status = 'active'
            session.save(update_fields=['answer', 'status', 'updated_at'])

        return Response(serialize_call(session), status=status.HTTP_200_OK)


class CallCandidateView(APIView):
    authentication_classes = []

    def post(self, request, call_id):
        role = request.data.get('role', 'caller')
        candidate = request.data.get('candidate')
        if not candidate:
            return Response({'status': 'ignored'}, status=status.HTTP_200_OK)

        with transaction.atomic():
            session = CallSession.objects.select_for_update().filter(call_id=call_id).first()
            if not session:
                return Response({'status': 'ignored'}, status=status.HTTP_200_OK)
            if role == 'caller':
                cands = list(session.caller_candidates or [])
                cands.append(candidate)
                session.caller_candidates = cands
                session.save(update_fields=['caller_candidates', 'updated_at'])
            else:
                cands = list(session.callee_candidates or [])
                cands.append(candidate)
                session.callee_candidates = cands
                session.save(update_fields=['callee_candidates', 'updated_at'])

        return Response({'status': 'ok'}, status=status.HTTP_200_OK)


class EndCallView(APIView):
    authentication_classes = []

    def post(self, request, call_id):
        action = request.data.get('action', 'end')
        if action == 'reject':
            new_status = 'rejected'
        elif action == 'missed':
            new_status = 'missed'
        else:
            new_status = 'ended'
        CallSession.objects.filter(call_id=call_id).update(
            status=new_status,
            student_active_notes=[],
            teacher_active_notes=[],
            updated_at=timezone.now(),
        )
        return Response({'status': new_status}, status=status.HTTP_200_OK)


class CallPianoStateView(APIView):
    authentication_classes = []

    def get(self, request, call_id):
        role = (request.query_params.get('role') or 'teacher').strip().lower()
        session = (
            CallSession.objects.filter(call_id=call_id)
            .values(
                'status',
                'student_active_notes',
                'student_base_octave',
                'teacher_active_notes',
                'teacher_base_octave',
            )
            .first()
        )
        if not session or session['status'] != 'active':
            return Response(
                {
                    'status': session['status'] if session else 'ended',
                    'peer_notes': [],
                    'peer_base_octave': 3,
                    'notes': [],
                    'base_octave': 3,
                },
                status=status.HTTP_200_OK,
            )

        if role == 'student':
            peer_notes = session['teacher_active_notes'] or []
            peer_octave = session['teacher_base_octave'] or 3
        else:
            peer_notes = session['student_active_notes'] or []
            peer_octave = session['student_base_octave'] or 3

        return Response(
            {
                'status': session['status'],
                'peer_notes': peer_notes,
                'peer_base_octave': peer_octave,
                'notes': peer_notes,
                'base_octave': peer_octave,
            },
            status=status.HTTP_200_OK,
        )

    def post(self, request, call_id):
        role = (request.data.get('role') or 'student').strip().lower()
        notes = request.data.get('notes')
        if not isinstance(notes, list):
            notes = []
        clean_notes = [str(n) for n in notes[:24]]
        try:
            base_octave = int(request.data.get('base_octave', 3))
        except (TypeError, ValueError):
            base_octave = 3
        base_octave = max(1, min(6, base_octave))

        if role == 'teacher':
            CallSession.objects.filter(call_id=call_id, status='active').update(
                teacher_active_notes=clean_notes,
                teacher_base_octave=base_octave,
                updated_at=timezone.now(),
            )
        else:
            CallSession.objects.filter(call_id=call_id, status='active').update(
                student_active_notes=clean_notes,
                student_base_octave=base_octave,
                updated_at=timezone.now(),
            )
        return Response(
            {'status': 'ok', 'role': role, 'notes': clean_notes, 'base_octave': base_octave},
            status=status.HTTP_200_OK,
        )


from .models import JamRoom, PerformanceRecording, SynthPreset
from .serializers import (
    JamRoomSerializer, 
    PerformanceRecordingSerializer, 
    SynthPresetSerializer
)

def generate_room_code():
    chars = string.ascii_uppercase + string.digits
    return f"JAM-{''.join(random.choices(chars, k=5))}"

class StatusView(APIView):
    def get(self, request):
        db_engine = settings.DATABASES['default']['ENGINE'].split('.')[-1]
        is_postgres = 'postgres' in db_engine.lower()
        
        return Response({
            'status': 'healthy',
            'database': {
                'engine': db_engine,
                'is_postgresql': is_postgres,
                'name': str(settings.DATABASES['default']['NAME']),
                'host': str(settings.DATABASES['default'].get('HOST', 'localhost')),
            },
            'counts': {
                'active_rooms': JamRoom.objects.filter(is_active=True).count(),
                'recordings': PerformanceRecording.objects.count(),
                'presets': SynthPreset.objects.count(),
            },
            'webrtc_support': 'enabled',
            'version': '1.0.0-thesis'
        })

class FigmaTokensView(APIView):
    def get(self, request):
        tokens = {
            "$schema": "https://design-tokens.github.io/community-group/format/",
            "pianoDimensions": {
                "octaves": {"value": 2, "type": "number"},
                "totalKeys": {"value": 24, "type": "number"},
                "whiteKeyWidth": {"value": "48px", "type": "dimension"},
                "whiteKeyHeight": {"value": "220px", "type": "dimension"},
                "blackKeyWidth": {"value": "28px", "type": "dimension"},
                "blackKeyHeight": {"value": "136px", "type": "dimension"},
                "keyCornerRadius": {"value": "0 0 6px 6px", "type": "borderRadius"},
                "feltStripHeight": {"value": "8px", "type": "dimension"}
            },
            "colors": {
                "woodCasing": {"value": "#18141d", "type": "color"},
                "feltStrip": {"value": "#dc2626", "type": "color"},
                "whiteKey": {
                    "idle": {"value": "#fdfdfd", "type": "color"},
                    "hover": {"value": "#f1f5f9", "type": "color"},
                    "active": {"value": "#fef08a", "type": "color"}
                },
                "blackKey": {
                    "idle": {"value": "#1e293b", "type": "color"},
                    "hover": {"value": "#334155", "type": "color"},
                    "active": {"value": "#eab308", "type": "color"}
                },
                "accentGold": {"value": "#f59e0b", "type": "color"},
                "accentCyan": {"value": "#06b6d4", "type": "color"},
                "neonWebRTC": {"value": "#10b981", "type": "color"}
            },
            "typography": {
                "keyLabelFont": {"value": "Inter, sans-serif", "type": "fontFamily"},
                "shortcutFont": {"value": "JetBrains Mono, monospace", "type": "fontFamily"},
                "displayFont": {"value": "system-ui, sans-serif", "type": "fontFamily"}
            }
        }
        return Response(tokens)


class CreateRoomView(APIView):
    def post(self, request):
        host_name = request.data.get('host_name', 'Host Pianist')
        host_offer = request.data.get('offer', None)
        
        code = generate_room_code()
        while JamRoom.objects.filter(room_code=code).exists():
            code = generate_room_code()
            
        room = JamRoom.objects.create(
            room_code=code,
            host_name=host_name,
            host_offer=host_offer,
            host_candidates=[],
            guest_candidates=[],
            is_active=True
        )
        return Response(JamRoomSerializer(room).data, status=status.HTTP_201_CREATED)

class RoomDetailView(APIView):
    def get(self, request, room_code):
        room = get_object_or_404(JamRoom, room_code=room_code.upper())
        return Response(JamRoomSerializer(room).data)

    def delete(self, request, room_code):
        room = get_object_or_404(JamRoom, room_code=room_code.upper())
        room.delete()
        return Response({"message": "Room deleted"}, status=status.HTTP_204_NO_CONTENT)

class JoinRoomAnswerView(APIView):
    def post(self, request, room_code):
        room = get_object_or_404(JamRoom, room_code=room_code.upper())
        guest_name = request.data.get('guest_name', 'Guest Pianist')
        guest_answer = request.data.get('answer', None)
        
        room.guest_name = guest_name
        room.guest_answer = guest_answer
        room.save()
        return Response(JamRoomSerializer(room).data)

class AddCandidateView(APIView):
    def post(self, request, room_code):
        room = get_object_or_404(JamRoom, room_code=room_code.upper())
        role = request.data.get('role', 'host')
        candidate = request.data.get('candidate')
        
        if not candidate:
            return Response({"error": "No candidate provided"}, status=status.HTTP_400_BAD_REQUEST)
            
        if role == 'host':
            candidates = room.host_candidates or []
            candidates.append(candidate)
            room.host_candidates = candidates
        else:
            candidates = room.guest_candidates or []
            candidates.append(candidate)
            room.guest_candidates = candidates
            
        room.save()
        return Response({"status": "candidate added", "total": len(candidates)})

class ResetRoomView(APIView):
    def post(self, request, room_code):
        room = get_object_or_404(JamRoom, room_code=room_code.upper())
        room.host_offer = None
        room.guest_answer = None
        room.host_candidates = []
        room.guest_candidates = []
        room.save()
        return Response(JamRoomSerializer(room).data)


class RecordingListCreateView(APIView):
    def get(self, request):
        recordings = PerformanceRecording.objects.all()[:50]
        return Response(PerformanceRecordingSerializer(recordings, many=True).data)

    def post(self, request):
        serializer = PerformanceRecordingSerializer(data=request.data)
        if serializer.is_valid():
            recording = serializer.save()
            return Response(PerformanceRecordingSerializer(recording).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class RecordingDetailView(APIView):
    def get(self, request, pk):
        recording = get_object_or_404(PerformanceRecording, pk=pk)
        return Response(PerformanceRecordingSerializer(recording).data)

    def delete(self, request, pk):
        recording = get_object_or_404(PerformanceRecording, pk=pk)
        recording.delete()
        return Response({"message": "Recording deleted"}, status=status.HTTP_204_NO_CONTENT)

class ExportRecordingView(APIView):
    def get(self, request, pk):
        recording = get_object_or_404(PerformanceRecording, pk=pk)
        payload = {
            "title": recording.title,
            "performer": recording.performer,
            "preset": recording.preset_name,
            "tempo": recording.tempo,
            "duration": recording.duration_seconds,
            "note_count": recording.total_notes,
            "created_at": recording.created_at.isoformat(),
            "notes": recording.notes_data
        }
        response = HttpResponse(
            json.dumps(payload, indent=2), 
            content_type="application/json"
        )
        response['Content-Disposition'] = f'attachment; filename="{recording.title.replace(" ", "_")}.melody.json"'
        return response


class PresetListCreateView(APIView):
    def get(self, request):
        if not SynthPreset.objects.exists():
            default_presets = [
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
                    "description": "Soulful 70s vintage electric piano with chorus",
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
                    "description": "Bright percussive key pluck with cathedral reverb",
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
                    "description": "Classic rotary gospel/jazz tonewheel organ",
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
            for p in default_presets:
                SynthPreset.objects.create(**p)

        presets = SynthPreset.objects.all()
        return Response(SynthPresetSerializer(presets, many=True).data)

    def post(self, request):
        serializer = SynthPresetSerializer(data=request.data)
        if serializer.is_valid():
            preset = serializer.save(is_builtin=False)
            return Response(SynthPresetSerializer(preset).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
