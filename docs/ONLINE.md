# Saving homes online

Accounts need a [Supabase](https://supabase.com) project. The free plan is enough to start.

1. **Create a project.** Pick a region near the people who will use it.
2. **Create the table.** Open the SQL Editor, paste all of `supabase/schema.sql` and run it.
3. **Allow the site.** Under Authentication, URL Configuration, set the Site URL to
   `https://vijayjoshi17.github.io/dreamspace/` and add these redirect URLs:
   - `https://vijayjoshi17.github.io/dreamspace/`
   - `http://localhost:5173/` for development
4. **Connect the app.** Put the project URL and the publishable key (or the older `anon` key)
   into `.env`. Both are public. The secret or `service_role` key must never go there.
5. **Set up email.** The mail service that comes with Supabase only writes to members of
   your own Supabase team, and only a few times an hour. That is enough to try it out. Before
   others can sign in, enter a mail service of your own under Authentication, Emails, SMTP
   Settings.

Free projects are paused after about a week without use. Homes stay in the browser
meanwhile, and are sent once the project runs again.
