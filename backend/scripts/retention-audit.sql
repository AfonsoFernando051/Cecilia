-- Apenas totais. Uma conta pode ter resíduos em mais de uma tabela.
SELECT count(*) FILTER (WHERE purged_at IS NULL AND purge_after <= now())::int AS due,
       count(*) FILTER (WHERE purged_at IS NOT NULL AND (
         EXISTS (SELECT FROM users u WHERE u.id = d.user_id AND (
           u.email <> '' OR u.display_name <> 'Conta excluída' OR u.auth_issuer <> 'deleted'
           OR u.auth_subject <> u.id::text OR u.is_admin OR u.is_moderator
         ))
         OR EXISTS (SELECT FROM user_credentials c WHERE c.user_id = d.user_id)
         OR EXISTS (SELECT FROM user_google_links g WHERE g.user_id = d.user_id)
         OR EXISTS (SELECT FROM password_reset_tokens r WHERE r.user_id = d.user_id)
         OR EXISTS (SELECT FROM auth_sessions a WHERE a.user_id = d.user_id AND a.revoked_at IS NULL)
         OR EXISTS (SELECT FROM notification_preferences p WHERE p.user_id = d.user_id)
         OR EXISTS (SELECT FROM notification_deliveries n WHERE n.user_id = d.user_id)
         OR EXISTS (SELECT FROM push_subscriptions s WHERE s.user_id = d.user_id)
         OR EXISTS (SELECT FROM signup_notice_preferences sp WHERE sp.user_id = d.user_id)
         OR EXISTS (SELECT FROM signup_notices sn
                    WHERE sn.recipient_id = d.user_id OR sn.user_id = d.user_id)
         OR EXISTS (SELECT FROM signup_digests sd WHERE sd.recipient_id = d.user_id)
       ))::int AS residual_accounts
FROM account_deletions d;
