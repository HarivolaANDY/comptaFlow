from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'partners', views.PartenaireViewSet, basename='partner')
router.register(r'documents', views.DocumentViewSet, basename='document')
router.register(r'open-items', views.OpenItemViewSet, basename='openitem')
router.register(r'payments', views.PaiementViewSet, basename='payment')
router.register(r'allocations', views.AllocationViewSet, basename='allocation')
router.register(r'disputes', views.LitigeViewSet, basename='dispute')
router.register(r'reminders', views.RelanceViewSet, basename='reminder')
router.register(r'provisions/evaluations', views.ProvisionEvaluationViewSet, basename='provision-evaluation')
router.register(r'provisions/entries', views.ProvisionEntryViewSet, basename='provision-entry')
router.register(r'writeoffs', views.WriteOffViewSet, basename='writeoff')
router.register(r'factures', views.FactureViewSet, basename='facture')
router.register(r'snapshots', views.SnapshotViewSet, basename='snapshot')

urlpatterns = [
    path('', include(router.urls)),
]
