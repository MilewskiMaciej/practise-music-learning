from django.urls import path
from .views import (
    StatusView,
    RegisterView,
    CheckUsernameView,
    LoginView,
    DeleteAccountView,
    StudyMaterialListCreateView,
    StudyMaterialDetailView,
    StudyMaterialFileView,
    StudyMaterialDownloadView,
    TeacherListView,
    ConsultationListCreateView,
    ConsultationDetailView,
    DirectMessageListCreateView,
    TypingStatusView,
    StartCallView,
    ActiveCallView,
    AnswerCallView,
    CallCandidateView,
    EndCallView,
    FigmaTokensView,
    CreateRoomView,
    RoomDetailView,
    JoinRoomAnswerView,
    AddCandidateView,
    ResetRoomView,
    RecordingListCreateView,
    RecordingDetailView,
    ExportRecordingView,
    PresetListCreateView
)

urlpatterns = [
    # Status & Auth & Figma specs
    path('status/', StatusView.as_view(), name='status'),
    path('auth/register/', RegisterView.as_view(), name='auth-register'),
    path('auth/check-username/', CheckUsernameView.as_view(), name='auth-check-username'),
    path('auth/login/', LoginView.as_view(), name='auth-login'),
    path('auth/delete/', DeleteAccountView.as_view(), name='auth-delete'),
    path('materials/', StudyMaterialListCreateView.as_view(), name='material-list-create'),
    path('materials/<int:pk>/', StudyMaterialDetailView.as_view(), name='material-detail'),
    path('materials/<int:pk>/view/', StudyMaterialFileView.as_view(), name='material-view'),
    path('materials/<int:pk>/download/', StudyMaterialDownloadView.as_view(), name='material-download'),
    path('teachers/', TeacherListView.as_view(), name='teacher-list'),
    path('consultations/', ConsultationListCreateView.as_view(), name='consultation-list-create'),
    path('consultations/<int:pk>/', ConsultationDetailView.as_view(), name='consultation-detail'),
    path('messages/', DirectMessageListCreateView.as_view(), name='message-list-create'),
    path('messages/typing/', TypingStatusView.as_view(), name='message-typing'),
    path('calls/start/', StartCallView.as_view(), name='call-start'),
    path('calls/active/', ActiveCallView.as_view(), name='call-active'),
    path('calls/<str:call_id>/answer/', AnswerCallView.as_view(), name='call-answer'),
    path('calls/<str:call_id>/candidate/', CallCandidateView.as_view(), name='call-candidate'),
    path('calls/<str:call_id>/end/', EndCallView.as_view(), name='call-end'),
    path('figma-tokens/', FigmaTokensView.as_view(), name='figma-tokens'),
    
    # WebRTC Jam Rooms signaling
    path('rooms/create/', CreateRoomView.as_view(), name='create-room'),
    path('rooms/<str:room_code>/', RoomDetailView.as_view(), name='room-detail'),
    path('rooms/<str:room_code>/answer/', JoinRoomAnswerView.as_view(), name='room-answer'),
    path('rooms/<str:room_code>/candidate/', AddCandidateView.as_view(), name='add-candidate'),
    path('rooms/<str:room_code>/reset/', ResetRoomView.as_view(), name='reset-room'),
    
    # Performance Recordings
    path('recordings/', RecordingListCreateView.as_view(), name='recording-list-create'),
    path('recordings/<uuid:pk>/', RecordingDetailView.as_view(), name='recording-detail'),
    path('recordings/<uuid:pk>/export/', ExportRecordingView.as_view(), name='recording-export'),
    
    # Synthesizer Presets
    path('presets/', PresetListCreateView.as_view(), name='preset-list-create'),
]
