from typing import Any


class JobPilotException(Exception):
    """Base exception for JobPilot application"""
    def __init__(self, message: str, details: dict[str, Any] | None = None):
        self.message = message
        self.details = details or {}
        super().__init__(self.message)


class AuthenticationError(JobPilotException):
    """Authentication related errors"""
    pass


class AuthorizationError(JobPilotException):
    """Authorization related errors"""
    pass


class ValidationError(JobPilotException):
    """Data validation errors"""
    pass


class DatabaseError(JobPilotException):
    """Database operation errors"""
    pass


class ExternalServiceError(JobPilotException):
    """External service/API errors"""
    pass
