-- Allow the confirmation email sent to a guest once their reply is read as YES (kind 'confirmation').
alter table messages drop constraint if exists messages_kind_check;
alter table messages add constraint messages_kind_check check (kind in
  ('invite','reminder','clarification','waitlist','confirmation','final','escalation','file_error','unmatched_notice','send_failure','reply','auto_reply'));
