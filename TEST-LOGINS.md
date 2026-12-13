# Test logins (dummy data only)

Everything below is **dummy**: made-up names, made-up numbers, and one fixed code.
No WhatsApp message is sent. These logins exist only on your own computer (the local
Firebase emulator), never on the real site.

## One code for everyone

**OTP: `482916`**

Every number gets this code: staff, ward members, members the Pradhan adds later,
and villagers filing a complaint.

## Staff logins

Open **http://127.0.0.1:5180/staff/login**, type the mobile number, tap the button, then type `482916`.

| Who | Role | Mobile number |
|---|---|---|
| सुनीता देवी | **Pradhan** (all rights) | **91231 23101** |
| मोहनलाल | Up-sarpanch (staff, no extra rights) | 91231 23102 |
| रमेश कुमार | Staff: notices, complaint box, content | **91231 23103** |
| विकास यादव | Staff: content | 91231 23104 |
| सुरेश चंद | Ward 1 member | 91231 23111 |
| सीता देवी | Ward 2 member | 91231 23112 |
| भंवरलाल | Ward 3 member | 91231 23113 |
| राधा कुमारी | Ward 4 member | 91231 23114 |
| रामेश्वर प्रसाद | **Ward 5 member** | **91231 23115** |
| मंजू देवी | Ward 6 member | 91231 23116 |
| हरिराम | Ward 7 member | 91231 23117 |
| पूजा कुमारी | Ward 8 member | 91231 23118 |
| कैलाश चंद | Ward 9 member | 91231 23119 |
| संतोष देवी | Ward 10 member | 91231 23120 |
| महेश कुमार | Ward 11 member | 91231 23121 |

A member the Pradhan adds from **Members** logs in the same way: their number, then `482916`.

## Filing a complaint as a villager

Open **http://127.0.0.1:5180/complaint**. Use any 10-digit mobile number that starts
with 6, 7, 8 or 9 (for example `98765 43210`), then `482916`.
One complaint per number each time the box opens; use a different number for the next one.

## Starting it on your computer

Run each in its own terminal, from the project folder:

```
npm run emulators      # local Firebase; wait for "All emulators ready"
npm run seed           # loads the dummy data and the logins above
npm run dev            # the app on http://127.0.0.1:5180
```

Running `npm run seed` again puts everything back to the starting dummy data.

## If login does not work

- **"… सेकंड बाद नया कोड मंगाएं"** (ask for a new code in … seconds): wait, or just type `482916` — the code never changes.
- **"बहुत ज़्यादा प्रयास"** (too many tries): run `npm run seed` to reset, or try another number from the table.
- **"यह नंबर पंचायत टीम में नहीं जुड़ा है"** (not part of the panchayat team): the number is not in the table above
  (or the data was not seeded; run `npm run seed`).
- The fixed code comes from `functions/.env.local` (`OTP_SENDER=fixed`) and
  `functions/.secret.local` (`FIXED_OTP_CODE=482916`). Both files stay on this computer only.
