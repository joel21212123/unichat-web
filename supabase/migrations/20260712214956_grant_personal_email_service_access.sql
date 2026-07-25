-- The Edge Function uses service_role after validating the user's JWT.
-- Non-public schemas require an explicit USAGE grant for direct status reads.
GRANT USAGE ON SCHEMA identity TO service_role;
GRANT SELECT ON TABLE identity.correo_personal TO service_role;
