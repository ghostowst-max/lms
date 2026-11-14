-- Une correction manuelle ne se modifie pas : la plus recente fait foi (ajout seul).
CREATE FUNCTION evaluation_manuelle_immuable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'EvaluationManuelle est en ajout seul (% interdit)', TG_OP
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "EvaluationManuelle_immuable"
  BEFORE UPDATE OR DELETE ON "EvaluationManuelle"
  FOR EACH ROW EXECUTE FUNCTION evaluation_manuelle_immuable();
