from django.urls import path
from . import views
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)
from users.serializers import MyTokenObtainPairSerializer

urlpatterns = [
    # --- Accounts ---
    # Les routes spécifiques AVANT <int:pk>
    path('accounts/import_pcg/', views.import_pcg, name='account-import-pcg'),
    path('accounts/<int:pk>/', views.account_list, name='account-detail'),
    path('accounts/', views.account_list, name='account-list'),

    # --- Entries ---
    # Les routes spécifiques AVANT <int:pk>
    path('entries/import-excel/', views.import_entries_excel, name='entries-import-excel'),
    path('entries/import-json/', views.import_entries_json, name='entries-import-json'),
    path('entries/bulk-import/', views.import_entries_bulk, name='entries-bulk-import'),
    path('entries/<int:pk>/', views.entry_list, name='entry-detail'),
    path('entries/', views.entry_list, name='entry-list'),

    # --- Auth JWT ---
    path('api/token/', TokenObtainPairView.as_view(serializer_class=MyTokenObtainPairSerializer), name='token_obtain_pair'),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
]