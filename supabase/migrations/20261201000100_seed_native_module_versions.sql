-- NEXUS — premières versions natives installables
-- Les manifestes sont descriptifs : aucun code arbitraire n'est exécuté par le client.
INSERT INTO public.module_versions (module_id, version, manifest, schema, validation_status)
SELECT
  m.id,
  '1.0.0',
  jsonb_build_object(
    'name', m.name,
    'slug', m.slug,
    'description', m.description,
    'category', m.category,
    'icon', m.icon,
    'entrypoint', 'native'
  ),
  '{}'::jsonb,
  'validated'
FROM public.modules m
WHERE m.slug IN ('notes', 'tasks', 'calendar', 'weather')
ON CONFLICT (module_id, version) DO UPDATE
SET manifest = EXCLUDED.manifest,
    validation_status = 'validated';
