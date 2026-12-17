-- Apenas totais. Uma conta pode ter resíduos em mais de uma tabela.
SELECT count(*) FILTER (WHERE purged_at IS NULL AND purge_after <= now())::int AS due,
       count(*) FILTER (WHERE purged_at IS NOT NULL AND (
         EXISTS (SELECT FROM notification_preferences p WHERE p.user_id = d.user_id)
         OR EXISTS (SELECT FROM notification_deliveries n WHERE n.user_id = d.user_id)
         OR EXISTS (SELECT FROM push_subscriptions s WHERE s.user_id = d.user_id)
       ))::int AS residual_accounts
FROM account_deletions d;
