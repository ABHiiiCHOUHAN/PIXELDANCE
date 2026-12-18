/**
 * PIXELDANCE Project Video (.pdpv) schema builder, validator, and timeline sampler.
 * Used by both the live Three.js studio (src/main.js) and automated playback verification.
 */

export const PDPV_SCHEMA = "pixeldance.pdpv.v1";

export const DEFAULT_SCENE_METADATA = {
  id: "polar-bear-survival",
  rigs: ["ice", "den", "torso", "paw"],
  timelineSegments: [
    { start: 0.0, end: 2.0, rig: "ice", mode: "REAL SPEED" },
    { start: 2.0, end: 3.25, rig: "den", mode: "SNOW DEN" },
    { start: 3.25, end: 4.5, rig: "ice", mode: "REAL SPEED" },
    { start: 4.5, end: 7.5, rig: "torso", mode: "MACRO 2X" },
    { start: 7.5, end: 9.5, rig: "paw", mode: "PAW GRIP" },
    { start: 9.5, end: 10.0, rig: "ice", mode: "REAL SPEED" },
  ],
};

export function slugifyProjectName(name) {
  const cleaned = String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || `reel-${Date.now().toString(36)}`;
}

function assertCueList(list, label) {
  if (!Array.isArray(list)) {
    throw new Error(`Invalid .pdpv storyboard: ${label} must be an array.`);
  }
  for (let i = 0; i < list.length; i += 1) {
    const cue = list[i];
    if (
      !cue ||
      typeof cue.start !== "number" ||
      typeof cue.end !== "number" ||
      !Number.isFinite(cue.start) ||
      !Number.isFinite(cue.end) ||
      cue.end <= cue.start
    ) {
      throw new Error(`Invalid .pdpv cue at ${label}[${i}]: bad start/end bounds.`);
    }
  }
}

/**
 * Validates and normalizes a parsed .pdpv (or legacy .pixeldance.json) object.
 * Returns normalized metadata + scene/storyboard/settings ready for playback.
 */
export function validatePdpvProject(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Root .pdpv payload must be a JSON object.");
  }

  const schema = String(raw.schema || PDPV_SCHEMA);
  if (schema !== PDPV_SCHEMA && schema !== "pixeldance.reel.v1") {
    throw new Error(`Unsupported .pdpv schema "${schema}".`);
  }

  const duration = Number(raw.duration ?? 10.0);
  const bpm = Number(raw.bpm ?? 120);
  if (!Number.isFinite(duration) || duration <= 0 || duration > 120) {
    throw new Error("Invalid .pdpv duration: must be between 0 and 120 seconds.");
  }
  if (!Number.isFinite(bpm) || bpm <= 0 || bpm > 300) {
    throw new Error("Invalid .pdpv bpm: must be positive.");
  }

  const sb = raw.storyboard || {};
  assertCueList(sb.voiceoverCues || [], "voiceoverCues");
  assertCueList(sb.popCues || [], "popCues");
  assertCueList(sb.calloutCues || [], "calloutCues");

  const scene = raw.scene && typeof raw.scene === "object" ? raw.scene : {};
  const segments = Array.isArray(scene.timelineSegments) && scene.timelineSegments.length > 0
    ? scene.timelineSegments
    : DEFAULT_SCENE_METADATA.timelineSegments;
  assertCueList(segments, "scene.timelineSegments");

  const id = slugifyProjectName(raw.id || raw.name || "polar-bear-survival");
  const name = String(raw.name || id).trim().slice(0, 64) || id;
  const topicBanner = String(raw.topicBanner || name.toUpperCase()).slice(0, 48);

  return {
    schema: PDPV_SCHEMA,
    id,
    name,
    bpm,
    duration,
    topicBanner,
    scene: {
      id: String(scene.id || DEFAULT_SCENE_METADATA.id),
      rigs: Array.isArray(scene.rigs) && scene.rigs.length > 0
        ? scene.rigs.map(String)
        : [...DEFAULT_SCENE_METADATA.rigs],
      timelineSegments: segments.map((seg) => ({
        start: Number(seg.start),
        end: Number(seg.end),
        rig: String(seg.rig || "ice"),
        mode: String(seg.mode || "REAL SPEED"),
      })),
    },
    updatedAt: String(raw.updatedAt || new Date().toISOString()),
    settings: raw.settings && typeof raw.settings === "object" ? { ...raw.settings } : {},
    storyboard: {
      voiceoverCues: structuredClone(sb.voiceoverCues || []),
      popCues: structuredClone(sb.popCues || []),
      calloutCues: structuredClone(sb.calloutCues || []),
    },
  };
}

/**
 * Deterministically evaluates active scene rig, beat, and storyboard cues at `timeSec`.
 */
export function samplePdpvPlaybackFrame(pdpv, timeSec) {
  const duration = pdpv.duration || 10.0;
  const wrapped = ((timeSec % duration) + duration) % duration;
  const beatDuration = 60 / (pdpv.bpm || 120);
  const beatIndex1 = Math.min(
    Math.round(duration / beatDuration),
    Math.floor(wrapped / beatDuration) + 1,
  );

  const segment =
    pdpv.scene.timelineSegments.find((s) => wrapped >= s.start && wrapped < s.end) ||
    pdpv.scene.timelineSegments[0];

  const voiceover =
    pdpv.storyboard.voiceoverCues.find((c) => wrapped >= c.start && wrapped < c.end) || null;
  const pop =
    pdpv.storyboard.popCues.find((c) => wrapped >= c.start && wrapped < c.end) || null;
  const callout =
    pdpv.storyboard.calloutCues.find((c) => wrapped >= c.start && wrapped < c.end) || null;

  return {
    time: Number(wrapped.toFixed(3)),
    beatIndex1,
    rig: segment?.rig || "ice",
    mode: segment?.mode || "REAL SPEED",
    voiceover,
    pop,
    callout,
  };
}
