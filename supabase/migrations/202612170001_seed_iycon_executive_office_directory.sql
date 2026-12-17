-- IYCON: Seed the approved-for-review office directory (not appointments).
-- This inserts office definitions only. It does not appoint users or grant roles.
begin;

do $$
declare
  v_resp_type text;
  v_resp_udt text;
  v_resp_element text;
  v_resp_expr text;
  v_rows integer;
  r record;
begin
  select data_type, udt_name
    into v_resp_type, v_resp_udt
  from information_schema.columns
  where table_schema='public'
    and table_name='executive_offices'
    and column_name='responsibilities';

  if v_resp_type='ARRAY' then
    select element_types.udt_name into v_resp_element
    from information_schema.element_types
    where object_schema='public' and object_name='executive_offices' and collection_name='responsibilities';
  end if;

  if v_resp_type is null then
    raise exception 'public.executive_offices.responsibilities was not found. Check Migration 002 before applying this seed.';
  end if;

  for r in
    select * from (values
      ('president','President','Institutional leadership, representation and strategic direction','Executive briefings; strategic priorities; approvals; institution-wide oversight',1),
      ('vice_president','Vice President','Supports the President and coordinates delegated priorities','Delegated assignments; cross-office coordination; progress reviews; acting leadership support',2),
      ('general_secretary','General Secretary','Official records, correspondence, minutes and resolutions','Incoming and outgoing correspondence; meeting minutes; resolutions; official registers; records custody',3),
      ('assistant_general_secretary','Assistant General Secretary','Supports secretariat operations and records','Draft minutes; records preparation; correspondence follow-up; document indexing; secretariat support',4),
      ('financial_secretary','Financial Secretary','Contribution records, financial correspondence and reporting','Member contribution register; payment schedules; financial correspondence; periodic financial reports',5),
      ('treasurer','Treasurer','Custody, disbursement records and approved financial transactions','Receipts; payment vouchers; cashbook; bank reconciliation; custody and reporting of approved funds',6),
      ('public_relations_officer','Public Relations Officer','Official communication and community relations','Official announcements; press statements; media enquiries; stakeholder communication; public response',7),
      ('director_media_publicity','Director of Media & Publicity','Media production, publications and publicity','Media calendar; photography; video production; publications; campaign assets; publicity reports',8),
      ('director_welfare','Director of Welfare','Member welfare, support and wellbeing initiatives','Welfare intake; confidential case follow-up; assistance coordination; referrals; welfare programme reporting',9),
      ('director_organisation','Director of Organisation','Coordination, mobilisation and operational planning','Member mobilisation; committee coordination; event logistics; operational checklists; field reports',10),
      ('director_culture_heritage','Director of Culture & Heritage','Iwo heritage, cultural programmes and identity','Cultural programmes; heritage archive; ceremonies; cultural preservation; identity materials',11),
      ('director_projects_development','Director of Projects & Development','Project proposals, delivery and progress reporting','Project pipeline; concept notes; proposals; budgets; milestones; delivery and impact reports',12),
      ('software_development_officer','Software & Development Officer','Digital headquarters, software development, technical operations and system support','Platform releases; technical incidents; access reviews; integrations; development roadmap; system support',13),
      ('auditor','Auditor','Independent review, controls and audit reporting','Audit plan; evidence requests; control testing; financial and operational review; findings and recommendations',14)
    ) as offices(office_key,office_name,description,responsibilities,display_order)
  loop
    if v_resp_type='ARRAY' then
      v_resp_expr := format('string_to_array(%L, ''; '')::%I[]', r.responsibilities, v_resp_element);
    elsif v_resp_type='jsonb' then
      v_resp_expr := format('to_jsonb(string_to_array(%L, ''; ''))', r.responsibilities);
    elsif v_resp_type='json' then
      v_resp_expr := format('to_json(string_to_array(%L, ''; ''))', r.responsibilities);
    else
      v_resp_expr := quote_literal(r.responsibilities);
    end if;

    execute format(
      'update public.executive_offices
       set office_name=%L, description=%L, responsibilities=%s,
           display_order=%s, is_active=true
       where office_key=%L',
      r.office_name, r.description, v_resp_expr, r.display_order, r.office_key
    );
    get diagnostics v_rows = row_count;

    if v_rows = 0 then
      execute format(
        'insert into public.executive_offices
          (office_key, office_name, description, responsibilities, display_order, is_active)
         values (%L, %L, %L, %s, %s, true)',
        r.office_key, r.office_name, r.description, v_resp_expr, r.display_order
      );
    end if;
  end loop;
end $$;

commit;
