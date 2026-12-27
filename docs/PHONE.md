# Ringing the parent's own phone

Amma needs no app, no internet and no smartphone. Her phone rings, she picks up, and she talks. She can talk over the companion at any moment, and it stops to listen.

**What has been tested, on 27 December 2026.** The whole call runs against Sarvam's real models, with a stand-in for the phone company and Bulbul's voice as the parent. It has not yet been carried by a real phone line.

## Hear it without a phone line

With only a Sarvam key in `.env`:

```bash
npm run phone:rehearse
```

It takes about a minute, prints who spoke when, and saves both sides to `data/phone-rehearsal.wav`: the parent in the left ear, the companion in the right.

In three rehearsals the companion went quiet 0.5 to 0.8 seconds after she began to talk over it, and mostly answered 2 to 3 seconds after her last word. About 0.8 seconds of that is waiting to be sure she has finished.

## Set up a real line

The line comes from [Vobiz](https://www.vobiz.ai), an Indian phone service that [Sarvam documents](https://docs.sarvam.ai/api/integration/build-voice-agent-with-vobiz). Only you can do these steps.

1. Make an account, and complete [its identity check](https://www.vobiz.ai/docs/compliance/india/kyc).
2. Get an Indian number, and some credit for calls.
3. Put the account's Auth ID, Auth Token and the number in `.env`:

   ```
   VOBIZ_AUTH_ID=
   VOBIZ_AUTH_TOKEN=
   VOBIZ_NUMBER=
   ```
4. Install the tunnel that lets Vobiz reach this computer: `brew install cloudflared`
5. Start HaalChaal with `npm run phone`.
6. In Settings, save the parent's phone number. Try your own first. Then open Call and press **Ring**.

The computer has to stay on during the call. If you have your own public address, set `PHONE_PUBLIC_URL` to it, point it at port 8790 (`PHONE_PORT`) and use `npm start`.

## How both sides can talk at once

One connection to Saaras stays open for the whole call, so it hears her while the companion speaks.

| She does this | The companion does this |
|---|---|
| Says real words over it | Stops mid-sentence and answers what she said. The record keeps roughly the part of its line that she heard. |
| Says "haan" or "achha" along the way | Carries on. In the last second and a half of a line, it counts as her answer. |
| Goes on talking while a reply is being prepared | Drops that reply and answers everything she said together. |
| Talks over the first safety instruction in an emergency | Finishes it, then answers her. |
| Hangs up straight after saying something | Still judges it, and still raises the alert. |
| Says nothing for 20 seconds, or 90 after an emergency | Ends the call. |

Every line goes through the same steps as any other check-in: Prism judges it first, and checks the reply before it is spoken. See [architecture](ARCHITECTURE.md).

## What the outside can reach

The dashboard has no login, so it is never opened to the internet. A second, very small server listens on its own port, and the tunnel points only at that. It answers three addresses, each carrying a 48-character secret made for one call. The sound connection can be used once. Anything else gets "not found".

HaalChaal rings only the number saved for that parent, only when somebody presses the button, and only Indian numbers. The made-up numbers in the sample family are refused. A call ends after 15 minutes at most.

On a real call, the sound passes through Vobiz and Cloudflare as well as Sarvam.
