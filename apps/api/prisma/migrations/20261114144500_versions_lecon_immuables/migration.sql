-- Une version de lecon est un instantane : jamais modifiee ni supprimee.
CREATE FUNCTION lecon_version_immuable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'LeconVersion est en ajout seul (% interdit)', TG_OP
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "LeconVersion_immuable"
  BEFORE UPDATE OR DELETE ON "LeconVersion"
  FOR EACH ROW EXECUTE FUNCTION lecon_version_immuable();
