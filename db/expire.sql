delete from labs_flowdesk.workspaces where expires_at<=now();
delete from labs_flowdesk.rate_limits where created_at < now()-interval '1 hour';
