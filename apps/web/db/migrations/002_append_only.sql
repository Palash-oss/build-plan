-- LH-04: history is only ever added to. The database refuses changes even if the app has a bug.
create function refuse_change() returns trigger language plpgsql as $$
begin
  raise exception 'LH-04: % is append-only', tg_table_name;
end $$;

create trigger append_only before update or delete on decision_event for each row execute function refuse_change();
create trigger append_only before update or delete on audit_event for each row execute function refuse_change();
create trigger append_only before update or delete on signed_record for each row execute function refuse_change();
create trigger no_truncate before truncate on decision_event for each statement execute function refuse_change();
create trigger no_truncate before truncate on audit_event for each statement execute function refuse_change();
create trigger no_truncate before truncate on signed_record for each statement execute function refuse_change();

-- LH-05: a decision may carry the specification change it stands for, applied when it is approved.
alter table decision add column spec_item_id text references spec_item (id);
alter table decision add column spec_value text;
alter table decision add check ((spec_item_id is null) = (spec_value is null));

-- A decision's terms can't change after it is raised; only its status moves, and events say why.
create function refuse_new_terms() returns trigger language plpgsql as $$
begin
  if to_jsonb(new) - 'status' is distinct from to_jsonb(old) - 'status' then
    raise exception 'LH-04: the terms of a decision can''t change once it is raised';
  end if;
  return new;
end $$;
create trigger fixed_terms before update on decision for each row execute function refuse_new_terms();
create trigger no_delete before delete on decision for each row execute function refuse_change();
create trigger no_truncate before truncate on decision for each statement execute function refuse_change();
