begin;

-- listings.images is a legacy column. With #variable_conflict use_column,
-- the UPDATE read it instead of the already validated local gallery.
-- Qualify only the three reads in the UPDATE. Keep the current access checks,
-- revision guard, moderation triggers and grants. No existing rows are changed.
DO $migration$
DECLARE
  definition text := pg_get_functiondef('public.service_offer_command(text,boolean,text,jsonb)'::regprocedure);
  declaration text := 'DECLARE l listings; b service_listings;';
  old_assignment text := $old$image_url=images[1],extra_images=coalesce(images[2:cardinality(images)],'{}')$old$;
  new_assignment text := $new$image_url=offer_edit.images[1],extra_images=coalesce(offer_edit.images[2:cardinality(offer_edit.images)],'{}')$new$;
BEGIN
  IF position('<<offer_edit>>' in definition) > 0
    OR length(definition) - length(replace(definition, declaration, '')) <> length(declaration)
    OR length(definition) - length(replace(definition, old_assignment, '')) <> length(old_assignment)
  THEN
    RAISE EXCEPTION 'service_offer_gallery_dependency';
  END IF;
  definition := replace(definition, declaration, E'<<offer_edit>>\n' || declaration);
  EXECUTE replace(definition, old_assignment, new_assignment);
END;
$migration$;

commit;
