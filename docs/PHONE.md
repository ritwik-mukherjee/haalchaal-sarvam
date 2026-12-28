# Ringing the parent's own phone

Amma needs no app, no internet and no smartphone. Her phone rings, she picks up, and she talks. She can talk over the companion at any moment, and it stops to listen.

**What has been tested, on 27 December 2026.** The whole call runs against Sarvam's real models, with a stand-in for each phone service and Bulbul's voice as the parent. One real call has been placed through Exotel's trial: the phone rang and was answered, and was put down before anything was said back.

## Hear it without a phone line

With only a Sarvam key in `.env`:

```bash
npm run phone:rehearse
```

It plays Exotel's part, or Vobiz's with `-- --vobiz`. It takes about a minute, prints who spoke when, and saves both sides to `data/phone-rehearsal.wav`: the parent in the left ear, the companion in the right.

In three rehearsals the companion went quiet 0.5 to 0.8 seconds after she began to talk over it, and mostly answered 2 to 3 seconds after her last word. About 0.8 seconds of that is waiting to be sure she has finished.

## Set up a real line for free

[Exotel](https://exotel.com), an Indian phone service, gives every new account [a free trial](https://developer.exotel.com/docs/getting-started/trial-account): 7 days, some call credit and one number, with no identity check. It can ring up to 10 phones, each confirmed once with a code. Only you can do steps 1 to 3.

1. [Make an account](https://my.exotel.com/auth/register).
2. Under Settings, Whitelist Numbers, add the phone to ring and enter the code it receives. Start with your own.
3. Put the values from Settings, API Settings in `.env`, and the trial number from ExoPhones:

   ```
   EXOTEL_SID=
   EXOTEL_API_KEY=
   EXOTEL_API_TOKEN=
   EXOTEL_NUMBER=
   ```

   If you sign in at `my.in.exotel.com` and not `my.exotel.com`, also add `EXOTEL_REGION=mumbai`.
4. Install the free tunnel that lets the phone service reach this computer: `brew install cloudflared`
5. Start HaalChaal with `npm run phone`.
6. In Settings, save the same phone number. Then open Call and press **Ring**.

If the call is refused, Exotel may need to switch on its live voice feature, AgentStream, for your account. Ask its support.

### Or with Vobiz

[Vobiz](https://www.vobiz.ai) is the phone service [Sarvam documents](https://docs.sarvam.ai/api/integration/build-voice-agent-with-vobiz). It is paid, beyond a trial whose limits we could not confirm, and it has [an identity check](https://www.vobiz.ai/docs/compliance/india/kyc), and it has no limit on which numbers it rings. Fill in `VOBIZ_AUTH_ID`, `VOBIZ_AUTH_TOKEN` and `VOBIZ_NUMBER` instead. If both are filled in, Exotel is used.

The computer has to stay on during the call. If you have your own public address, set `PHONE_PUBLIC_URL` to it, point it at port 8790 (`PHONE_PORT`) and use `npm start`.

## Keeping the wait short

- The first line is written and voiced before the phone rings, so nobody picks up to silence. If that fails, nobody is rung.
- The voice is made while Prism is still checking the reply. If the reply fails, that sound is thrown away and never played.
- Sound is asked for in the format a phone line carries, a sixth of the size.
- Connections to Sarvam stay open between one reply and the next.

The rest is the internet connection of this computer. Use good Wi-Fi or a cable. Do not use a hotspot from the phone that is being rung: many phones pause their internet during a call.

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

## The same call in a browser

The parent's own screen (`/p/sunita`) uses the same conversation over an open line, a WebSocket on the main server, with fuller sound than a phone carries: µ-law at 16,000 samples a second, 16 KB a second each way, sent in quarter-second pieces. The microphone stays on for the whole call, so both sides can talk at once there too.

It replaced a version that recorded one turn, waited 2.2 seconds to be sure she had finished, and sent the recording. In a test on 28 December 2026, with recorded Hindi and Sarvam's real models, the companion began to answer about 1 to 2 seconds after Saaras had her words. Browsers without an open line, ready-made calls and Demo Mode still take turns.

## What the outside can reach

The dashboard has no login, so it is never opened to the internet. A second, very small server listens on its own port, and the tunnel points only at that. It answers three addresses, each carrying a 48-character secret made for one call. The sound connection can be used once. Anything else gets "not found".

HaalChaal rings only when somebody presses the button, and only Indian numbers: the one saved for that parent, or one that a visitor left on the `/try` page. Leaving a number never rings it. The request waits on the dashboard until the family presses Ring or Remove, and is deleted then, or after a week. The made-up numbers in the sample family are refused. With Exotel, pressing Hang up before she answers cannot stop the ringing, but nothing is said if she then picks up. A call ends after 15 minutes at most.

On a real call, the sound passes through the phone service and Cloudflare as well as Sarvam.
