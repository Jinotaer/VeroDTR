import asyncio
import json
import os
import edge_tts

VOICE = "en-US-AndrewMultilingualNeural"
RATE = "+2%"
OUT_DIR = os.path.abspath("public/promo/audio")
os.makedirs(OUT_DIR, exist_ok=True)

LINES = [
    ("vo-01", 0.7, "Every semester, thousands of On-the-Job Training hours are still tracked on paper sheets, scattered folders, and endless spreadsheets. There is a better way. Meet VeroDTR."),
    ("vo-02", 11.2, "VeroDTR is the verified OJT monitoring platform built for modern campuses — bringing attendance, shift guardrails, narrative reports, and official DTR exports into one clean workspace."),
    ("vo-03", 23.0, "It starts with the Coordinator Portal. Organize every college department into structured OJT cohorts, set required practicum hours, and monitor every batch from a single dashboard."),
    ("vo-04", 34.8, "Onboarding an entire class takes seconds. Copy a shareable invite link, share a unique join code, or search and invite students directly by name, student ID, or email."),
    ("vo-05", 46.8, "Stay ahead of attendance in real time. The Attendance Monitor distinguishes live photo-verified punches from manual entries, giving coordinators complete transparency across every host company."),
    ("vo-06", 59.0, "Need weekly accomplishments or midterm reflections? Post structured submission bins with clear due dates — and VeroDTR automatically notifies every enrolled student."),
    ("vo-07", 70.0, "Now switch to the Student Portal. Interns see their rendered hours, remaining balance, projected completion date, and daily pace at a glance — keeping every milestone crystal clear."),
    ("vo-08", 83.0, "Built-in morning and afternoon shift guardrails prevent off-shift punches, while required watermarked photo proof locks in every record. When it is time to submit, export an official CSC Form 48 Daily Time Record in one click."),
    ("vo-09", 97.2, "Submitting narrative reports is effortless. Attach multiple PDFs, documents, and site photos with auto-saved drafts and a full-screen lightbox viewer for instant review."),
    ("vo-10", 108.8, "Installable on any phone with a clean edge-to-edge mobile experience, VeroDTR works everywhere your interns do. Verified OJT. Zero paperwork. Get started today at verodtr.vercel.app."),
]

async def main():
    manifest = []
    for key, start_sec, text in LINES:
        out_path = os.path.join(OUT_DIR, f"{key}.mp3")
        if not (os.path.exists(out_path) and os.path.getsize(out_path) > 5000):
            for attempt in range(1, 5):
                try:
                    comm = edge_tts.Communicate(text, VOICE, rate=RATE)
                    await comm.save(out_path)
                    break
                except Exception as exc:
                    print(f"Retry {attempt} for {key}: {exc}")
                    await asyncio.sleep(2 * attempt)
            await asyncio.sleep(0.8)
        size = os.path.getsize(out_path)
        print(f"Ready {key}.mp3 ({size} bytes)")
        manifest.append({"id": key, "start": start_sec, "src": f"./audio/{key}.mp3", "text": text})
    with open(os.path.join(OUT_DIR, "vo-manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print("Voiceover generation complete!")

if __name__ == "__main__":
    asyncio.run(main())
