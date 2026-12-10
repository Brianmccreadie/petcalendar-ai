-- A calendar with a different theme each month (style 'mix') keeps its twelve theme ids here, January first.
alter table projects add column if not exists month_styles jsonb;
