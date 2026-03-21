-- Canonical Issue Resolver Schema
-- Foundation for title-to-issue mapping across price_history, character_appearances, and grading records
-- Rule: No character exposure may reference price_history directly - must go through canonical_issues

-- Canonical comic issue identity
create table if not exists canonical_issues (
  canonical_issue_id uuid primary key default gen_random_uuid(),

  publisher text not null,
  series_name text not null,
  issue_number text not null,
  publication_year int,

  normalized_key text unique not null,
  confidence_score numeric(5,2) not null check (confidence_score between 0 and 100),

  created_at timestamptz default now()
);

-- Links raw records to canonical issues
create table if not exists canonical_issue_links (
  link_id uuid primary key default gen_random_uuid(),

  canonical_issue_id uuid references canonical_issues(canonical_issue_id),
  source_table text not null, -- price_history, character_appearances, grading_records
  source_id text not null, -- can be uuid or other id types

  match_method text not null, -- EXACT, FUZZY_TITLE, SERIES_NUMERIC, MANUAL
  match_confidence numeric(5,2) not null check (match_confidence between 0 and 100),

  created_at timestamptz default now(),
  
  unique(source_table, source_id)
);

create index if not exists idx_canonical_issue_links_canonical_id 
  on canonical_issue_links(canonical_issue_id);
create index if not exists idx_canonical_issue_links_source 
  on canonical_issue_links(source_table, source_id);
create index if not exists idx_canonical_issues_normalized_key 
  on canonical_issues(normalized_key);
create index if not exists idx_canonical_issues_publisher_series 
  on canonical_issues(publisher, series_name);

-- Normalization helper function
create or replace function normalize_issue_key(
  p_publisher text,
  p_series text,
  p_issue text
) returns text as $$
select
  lower(
    regexp_replace(
      concat(p_publisher, '_', p_series, '_', p_issue),
      '[^a-z0-9]+',
      '_',
      'g'
    )
  );
$$ language sql immutable;

comment on table canonical_issues is 'Single canonical identity for comic issues, unifying price_history, series, and character_appearances';
comment on table canonical_issue_links is 'Maps raw records from various tables to their canonical issue identity';
comment on function normalize_issue_key is 'Creates a normalized key from publisher, series, and issue number for matching';
