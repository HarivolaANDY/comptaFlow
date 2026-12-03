from rest_framework_simplejwt.authentication import JWTAuthentication


class CookieJWTAuthentication(JWTAuthentication):
    """
    Custom authentication class that reads the access token from a cookie
    named 'access' instead of the Authorization header. It reuses the
    validation logic from SimpleJWT's JWTAuthentication.

    If the cookie is missing, invalid or expired, it returns None so other
    authentication classes may be attempted (an en-tête Authorization valide
    prend alors le relais). Un jeton refusé aboutit de toute façon à un 401 :
    aucune vue ne s'ouvre sans utilisateur authentifié.
    """

    def authenticate(self, request):
        raw_token = request.COOKIES.get('access')
        if raw_token is None:
            return None

        try:
            validated_token = self.get_validated_token(raw_token)
            user = self.get_user(validated_token)
        except Exception:
            # Cookie périmé : on laisse la classe suivante statuer.
            return None

        return (user, validated_token)
