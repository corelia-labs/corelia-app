-- Public profiles live at /<username>, next to the app's own pages. A username equal
-- to a page name would hide that profile behind the page, so those names are reserved.
CREATE TABLE private.reserved_usernames (
  name text PRIMARY KEY CHECK (name = lower(name))
);
ALTER TABLE private.reserved_usernames ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.reserved_usernames FROM PUBLIC, anon, authenticated;

INSERT INTO private.reserved_usernames(name) VALUES
  ('account'),('achievements'),('admin'),('api'),('assets'),('auth'),('avatar'),('career'),
  ('career-tracks'),('checkout'),('claim'),('cohorts'),('components'),('confirm-signup'),
  ('contests'),('cora'),('courses'),('email'),('email-assets'),('email-preview'),('feed'),
  ('hackathons'),('images'),('instructor'),('instructors'),('invites'),('jobs'),('leaderboard'),
  ('learn'),('learning-path'),('learning-principles'),('login'),('logo'),('notifications'),
  ('oauth'),('ocid-redirect'),('projects'),('search'),('settings'),('study'),('u'),('upgrade'),
  ('verify');

-- Returns NULL when the username is acceptable, otherwise the reason.
CREATE FUNCTION private.username_problem(value text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE
    WHEN value IS NULL OR value = '' THEN NULL
    WHEN char_length(value) NOT BETWEEN 3 AND 30 THEN 'length'
    WHEN value !~ '^[A-Za-z0-9]([A-Za-z0-9._-]*[A-Za-z0-9])?$' THEN 'charset'
    WHEN value ~* '\.(?:php|aspx?|jsp|cgi|txt|xml|json|m?js|css|map|html?|ico|png|jpe?g|gif|svg|webp|woff2?|ttf|zip|gz|sql|bak|env|git)$' THEN 'reserved'
    WHEN EXISTS (SELECT 1 FROM private.reserved_usernames r WHERE r.name = lower(value)) THEN 'reserved'
  END
$$;

-- Only checks usernames being set or changed, so existing accounts are not blocked
-- from editing their bio, avatar, etc.
CREATE FUNCTION private.guard_profile_username()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_problem text;
BEGIN
  IF TG_OP = 'INSERT' OR NEW.username IS DISTINCT FROM OLD.username THEN
    v_problem := private.username_problem(NEW.username);
    IF v_problem IS NOT NULL THEN
      RAISE EXCEPTION 'profile_username_%', v_problem USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_profile_username BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION private.guard_profile_username();

-- Rename existing holders of a reserved name to <name>_1, <name>_2, ... and keep evidence.
CREATE TABLE private.username_reclaim_log (
  profile_id uuid PRIMARY KEY,
  old_username text NOT NULL,
  new_username text NOT NULL,
  reclaimed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.username_reclaim_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.username_reclaim_log FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.reclaim_reserved_usernames()
RETURNS integer LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE r record; n integer; candidate text; moved integer := 0;
BEGIN
  FOR r IN
    SELECT p.id, p.username FROM public.profiles p
    JOIN private.reserved_usernames rs ON rs.name = lower(p.username)
  LOOP
    n := 0;
    LOOP
      n := n + 1;
      candidate := left(r.username, 30 - length('_' || n)) || '_' || n;
      EXIT WHEN private.username_problem(candidate) IS NULL
        AND NOT EXISTS (SELECT 1 FROM public.profiles q WHERE lower(q.username) = lower(candidate));
    END LOOP;
    INSERT INTO private.username_reclaim_log(profile_id, old_username, new_username)
    VALUES (r.id, r.username, candidate);
    UPDATE public.profiles SET username = candidate, updated_at = now() WHERE id = r.id;
    moved := moved + 1;
  END LOOP;
  RETURN moved;
END;
$$;

-- Up to p_limit valid, unused usernames close to p_base, for the "pick a name" suggestions.
-- The definer body lives in private; public is an invoker wrapper (Security Advisor rejects
-- a SECURITY DEFINER function in public that authenticated can execute).
CREATE FUNCTION private.suggest_usernames(p_base text, p_limit integer DEFAULT 5)
RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_clean text;
  v_head text;
  v_out text[] := '{}';
  v_candidate text;
  i integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;
  p_limit := least(greatest(coalesce(p_limit, 5), 1), 10);
  v_clean := regexp_replace(btrim(coalesce(p_base, '')), '[^A-Za-z0-9._-]+', '_', 'g');
  v_clean := regexp_replace(v_clean, '^[^A-Za-z0-9]+|[^A-Za-z0-9]+$', '', 'g');
  v_head := regexp_replace(left(v_clean, 26), '[^A-Za-z0-9]+$', '');
  IF v_head = '' THEN v_head := 'user'; END IF;

  WHILE cardinality(v_out) < p_limit AND i <= 50 LOOP
    v_candidate := CASE WHEN i = 0 THEN v_clean ELSE v_head || '_' || i END;
    IF v_candidate <> '' AND NOT (v_candidate = ANY(v_out)) AND private.username_problem(v_candidate) IS NULL
       AND NOT EXISTS (SELECT 1 FROM public.profiles q WHERE lower(q.username) = lower(v_candidate)) THEN
      v_out := v_out || v_candidate;
    END IF;
    i := i + 1;
  END LOOP;
  RETURN v_out;
END;
$$;

REVOKE ALL ON FUNCTION private.username_problem(text), private.guard_profile_username(),
  private.reclaim_reserved_usernames() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.suggest_usernames(text, integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.suggest_usernames(text, integer) TO authenticated;

CREATE FUNCTION public.suggest_usernames(p_base text, p_limit integer DEFAULT 5)
RETURNS text[] LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT private.suggest_usernames(p_base, p_limit);
$$;
REVOKE ALL ON FUNCTION public.suggest_usernames(text, integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.suggest_usernames(text, integer) TO authenticated;

SELECT private.reclaim_reserved_usernames();
