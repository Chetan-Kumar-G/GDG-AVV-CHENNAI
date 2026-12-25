import "server-only";
import { apply } from "@/app/actions/apply";
import { askQuestion, deleteTeam, postTeam, tickSteps, voteQuestion } from "@/app/actions/activities";
import { askAssistant } from "@/app/actions/ask";
import { castVote, proposeTalk, takeShift } from "@/app/actions/club";
import { addProject, removeProject, setLeaderboardVisibility } from "@/app/actions/community";
import { enterTeam, openHint, quitTeam, submitFlag } from "@/app/actions/ctf";
import { setTaskStatus } from "@/app/actions/events";
import { subscribeNewsletter } from "@/app/actions/loop";
import { updateProfile } from "@/app/actions/profile";
import { cancelRsvp, changeSeat, joinEvent, setPhotoChoice, submitFeedback, toggleSignupAlert } from "@/app/actions/rsvp";
import type { FormState } from "@/lib/forms";

// Everything a terminal may do: this list and nothing else. Nothing that takes money, changes a
// password, deletes the account or belongs to the admin area.

type Run = (args: (string | number | boolean)[], form: FormData) => Promise<FormState>;
const s = (v: unknown) => String(v ?? "");

export const ACTIONS: Record<string, Run> = {
  joinEvent: ([id], fd) => joinEvent(s(id), {}, fd),
  cancelRsvp: ([id]) => cancelRsvp(s(id)),
  signupAlert: ([id, on]) => toggleSignupAlert(s(id), on === true),
  photoChoice: ([id, no]) => setPhotoChoice(s(id), no === true),
  changeSeat: ([id], fd) => changeSeat(s(id), {}, fd),
  feedback: ([id], fd) => submitFeedback(s(id), {}, fd),
  vote: ([id], fd) => castVote(s(id), {}, fd),
  shift: ([id, join]) => takeShift(s(id), join === true),
  propose: (_, fd) => proposeTalk({}, fd),
  askQuestion: ([eventId], fd) => askQuestion(s(eventId), {}, fd),
  voteQuestion: ([id, eventId, up]) => voteQuestion(s(id), s(eventId), up === true),
  teamPost: (_, fd) => postTeam({}, fd),
  removeTeamPost: ([userId]) => deleteTeam(s(userId)),
  tickSteps: ([trackId], fd) => tickSteps(s(trackId), {}, fd),
  ctfEnter: ([ctfId], fd) => enterTeam(s(ctfId), {}, fd),
  ctfQuit: ([ctfId]) => quitTeam(s(ctfId)),
  ctfFlag: ([ctfId, challengeId], fd) => submitFlag(s(ctfId), s(challengeId), {}, fd),
  ctfHint: ([ctfId, challengeId, index]) => openHint(s(ctfId), s(challengeId), Number(index)),
  addProject: (_, fd) => addProject({}, fd),
  removeProject: ([id]) => removeProject(s(id)),
  leaderboardShow: ([on]) => setLeaderboardVisibility(on === true),
  profile: (_, fd) => updateProfile({}, fd),
  apply: (_, fd) => apply({}, fd),
  task: ([id, status]) => setTaskStatus(s(id), s(status)),
  newsletter: (_, fd) => subscribeNewsletter({}, fd),
  ask: async (_, fd) => {
    const { answer, error } = await askAssistant(s(fd.get("question")));
    return error ? { error } : { ok: answer };
  },
};
