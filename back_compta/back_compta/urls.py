"""
URL configuration for back_compta project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include
from django.views.generic import RedirectView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView, SpectacularRedocView

urlpatterns = [
    path('admin/', admin.site.urls),
    # Inclusion des routes API de l'app accounting
    path('api/', include('accounting.urls')),
    # Inclusion des routes du chatboot
    path('api/', include('chatbot.urls')),
    # Auth routes (register, login, me)
    path('api/auth/', include('users.urls')),
    # OpenItem Engine REST API
    path('api/v1/creance/', include('creance.urls')),
    # Profiling avec django-silk
    path('silk/', include('silk.urls', namespace='silk')),
    # Documentation OpenAPI
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/schema/swager', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/schema/redocs/', SpectacularRedocView.as_view(url_name='schema'), name='redocs'),
    path('', RedirectView.as_view(url='/admin/')),
]
