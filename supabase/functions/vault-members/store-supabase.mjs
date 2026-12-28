// Production store, on the tables from supabase/migrations.
/** @param {any} db a Supabase client made with the service role key */
export function supabaseStore(db) {
  const T = 'vault_members_submissions', E = 'vault_members_booking_events';
  /** @param {{ data: any, error: any }} r */
  const must = ({ data, error }) => { if (error) throw new Error(`db ${error.code || 'error'}`); return data; };
  return {
    /** The same request key always lands on the same row, so a retry can never add a second one.
     * @param {string} requestKey @param {string} formVersion @param {unknown} answers @param {'form' | 'calendly'} source */
    async save(requestKey, formVersion, answers, source) {
      return must(await db.from(T).upsert({ request_key: requestKey, form_version: formVersion, answers, source, updated_at: new Date().toISOString() }, { onConflict: 'request_key' }).select('id').single()).id;
    },
    /** @param {string} id */
    async exists(id) { return must(await db.from(T).select('id').eq('id', id).limit(1)).length > 0; },
    /** @param {string} uri */
    async findByInvitee(uri) { return must(await db.from(E).select('submission_id').eq('invitee_uri', uri).limit(1))[0]?.submission_id ?? null; },
    /** Newest first. */
    async list() { return must(await db.from(T).select('id,source,submitted_at,answers,booking_status,meeting_at').order('submitted_at', { ascending: false }).limit(1000)); },
    /** The booking status itself is worked out by a trigger in the database.
     * @param {{ kind: string, inviteeUri: string, submissionId: string, startsAt: string | null }} e */
    async addBookingEvent({ kind, inviteeUri, submissionId, startsAt }) {
      must(await db.from(E).upsert({ kind, invitee_uri: inviteeUri, submission_id: submissionId, starts_at: startsAt }, { onConflict: 'kind,invitee_uri', ignoreDuplicates: true }));
    },
  };
}
