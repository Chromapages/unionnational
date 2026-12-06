-- Disposable CI PostgreSQL only: the minimal Supabase identity objects used by these fixtures.
\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create table auth.users (id uuid primary key, email text);
