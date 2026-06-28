from rest_framework import status
from .exceptions import (
    OpenItemException,
    DocumentNotValidated, InvalidPartner, InvalidDocumentAmount,
    UnsupportedDocumentType, NegativeAmount, PaymentNotConfirmed,
    PaymentTooLarge, AmountTooLarge,
    AlreadySettled, AlreadyCancelled, AlreadyWrittenOff, AlreadyDisputed,
    AlreadyResolved, NotCancelled, ClosedOpenItem, HasPendingDispute,
    AmountExceedsRemaining, PartnerMismatch, AllocationNotFound,
    AlreadyReversed, HasAllocations,
    JournalEntryCreationFailed, NegativeRemainingAmount,
)


EXCEPTION_STATUS_MAP = {
    DocumentNotValidated: status.HTTP_400_BAD_REQUEST,
    InvalidPartner: status.HTTP_400_BAD_REQUEST,
    InvalidDocumentAmount: status.HTTP_400_BAD_REQUEST,
    UnsupportedDocumentType: status.HTTP_400_BAD_REQUEST,
    NegativeAmount: status.HTTP_400_BAD_REQUEST,
    PaymentNotConfirmed: status.HTTP_400_BAD_REQUEST,
    PaymentTooLarge: status.HTTP_400_BAD_REQUEST,
    AmountTooLarge: status.HTTP_400_BAD_REQUEST,
    AmountExceedsRemaining: status.HTTP_400_BAD_REQUEST,
    PartnerMismatch: status.HTTP_400_BAD_REQUEST,
    AlreadySettled: status.HTTP_409_CONFLICT,
    AlreadyCancelled: status.HTTP_409_CONFLICT,
    AlreadyWrittenOff: status.HTTP_409_CONFLICT,
    AlreadyDisputed: status.HTTP_409_CONFLICT,
    AlreadyResolved: status.HTTP_409_CONFLICT,
    NotCancelled: status.HTTP_409_CONFLICT,
    ClosedOpenItem: status.HTTP_409_CONFLICT,
    HasPendingDispute: status.HTTP_409_CONFLICT,
    HasAllocations: status.HTTP_409_CONFLICT,
    AlreadyReversed: status.HTTP_409_CONFLICT,
    AllocationNotFound: status.HTTP_404_NOT_FOUND,
    JournalEntryCreationFailed: status.HTTP_500_INTERNAL_SERVER_ERROR,
    NegativeRemainingAmount: status.HTTP_500_INTERNAL_SERVER_ERROR,
}


def handle_engine_exception(exc: OpenItemException):
    http_status = EXCEPTION_STATUS_MAP.get(type(exc), status.HTTP_400_BAD_REQUEST)
    return http_status
