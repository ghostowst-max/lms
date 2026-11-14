-- Les traces d'apprentissage sont en ajout seul : toute modification ou suppression ligne a
-- ligne est refusee par la base, quelle que soit l'application qui se connecte.
-- (TRUNCATE n'est pas concerne : il sert aux tests et a la remise a zero des environnements.)
CREATE FUNCTION trace_apprentissage_immuable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'TraceApprentissage est en ajout seul (% interdit)', TG_OP
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "TraceApprentissage_immuable"
  BEFORE UPDATE OR DELETE ON "TraceApprentissage"
  FOR EACH ROW EXECUTE FUNCTION trace_apprentissage_immuable();
