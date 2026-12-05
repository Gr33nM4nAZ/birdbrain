# Security architecture

- Public founding-tester pages read only the bounded `get_public_founding_slots` summary; raw slot records are restricted to super admins to avoid exposing internal configuration.
- Client notification creation is limited to self-reminders or authorized same-farm duty assignments; trusted scheduled notifications retain service-role access.
- Preview and email-asset client writes bind `owner_id` to the authenticated uploader; public image reading remains unchanged.