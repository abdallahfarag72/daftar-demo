# Database functions for the board

Call them with `Api.call(name, args)`. The database is fixed: use these, never change `supabase/`.
`p_device` is the random ID of this browser, which `Questions` already keeps.

| Function | Arguments | Result |
|---|---|---|
| `list_questions` | `p_device` | Rows, newest first: `id`, `body`, `author`, `created_at`, `answered`, `mine` (asked from this device), `votes` (number), `voted` (this device has voted) |
| `ask_question` | `p_device`, `p_body`, `p_author` | Nothing. At most 5 a minute per device |
| `set_vote` | `p_device`, `p_question`, `p_voted` | Nothing. `true` adds this device's vote, `false` removes it. One vote per device. Does not check who asked the question |
| `is_host` | none | `true` for the signed-in host |
| `set_answered` | `p_question`, `p_answered` | Nothing. Host only |
| `hide_question` | `p_question` | Nothing. Host only |
| `clear_questions` | none | Nothing. Host only. Hides every question |

Errors arrive as an `Error` whose message can be shown to people as it is.
