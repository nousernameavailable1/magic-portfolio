INSERT INTO public_route_locks (path, locked, listed, updated_at)
SELECT '/projects/self-hosted-vpn', locked, listed, updated_at
FROM public_route_locks
WHERE path = '/projects/automate-design-handovers-with-a-figma-to-code-pipeline'
ON CONFLICT (path) DO NOTHING;

DELETE FROM public_route_locks
WHERE path = '/projects/automate-design-handovers-with-a-figma-to-code-pipeline';
