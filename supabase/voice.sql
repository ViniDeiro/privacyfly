-- Preserve current portfolio limits and default-deny access policies.
update storage.buckets
 set allowed_mime_types = array(select distinct mime from unnest(allowed_mime_types ||
 array['audio/mpeg','audio/mp4','audio/x-m4a','audio/ogg']) as mime)
 where id='portfolio' and allowed_mime_types is not null;
