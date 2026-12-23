// Production store. Same calls as store.mjs, on the tables from supabase/migrations.
/** @param {any} db a Supabase client made with the service role key */
export function supabaseStore(db) {
  const T = 'head_of_ai_submissions', E = 'head_of_ai_booking_events';
  /** @param {{ data: any, error: any }} r */
  const must = ({ data, error }) => { if (error) throw new Error(`db ${error.code || 'error'}`); return data; };
  return {
    /** @param {string} requestKey @param {string} formVersion @param {unknown} answers */
    async save(requestKey, formVersion, answers) {
      return must(await db.from(T).upsert({ request_key: requestKey, form_version: formVersion, answers, updated_at: new Date().toISOString() }, { onConflict: 'request_key' }).select('id').single()).id;
    },
    /** @param {string} id */
    async exists(id) { return Boolean(must(await db.from(T).select('id').eq('id', id).maybeSingle())); },
    /** @param {string} uri */
    async findByInvitee(uri) { return must(await db.from(E).select('submission_id').eq('invitee_uri', uri).limit(1))[0]?.submission_id ?? null; },
    /** The booking status itself is worked out by a trigger in the database.
     * @param {{ source: string, kind: string, inviteeUri: string, eventUri?: string | null, submissionId: string }} e */
    async addBookingEvent({ source, kind, inviteeUri, eventUri, submissionId }) {
      const r = await db.from(E).upsert({ source, kind, invitee_uri: inviteeUri, event_uri: eventUri ?? null, submission_id: submissionId }, { onConflict: 'source,kind,invitee_uri', ignoreDuplicates: true });
      if (r.error?.code === '23503') return false; // no such submission
      must(r);
      return true;
    },
  };
}
