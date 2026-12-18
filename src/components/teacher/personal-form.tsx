"use client";

import { FileUploader } from "./file-uploader";
import { LockedNotice, SaveBar, SelectField, TField, TextAreaField, Visibility, valueFrom } from "./fields";
import { useStepForm } from "./onboarding-shell";
import { savePersonalAction, setAvatarAction } from "@/lib/teacher/actions";
import { areaOptions } from "@/lib/reference";
import { AVATAR_BUCKET, BIO_MAX, GENDERS, avatarPath } from "@/lib/teacher/rules";


type Props = {
  userId: string; email: string; fullName: string; phone: string; displayName: string; area: string; gender: string; bio: string;
  avatarUrl?: string; locked: boolean; approved: boolean;
};

export function PersonalForm({ userId, email, fullName, phone, displayName, area, gender, bio, avatarUrl, locked, approved }: Props) {
  const { state, formAction, onChange } = useStepForm(savePersonalAction);
  const v = state.values;
  const fe = state.fieldErrors ?? {};
  return (
    <div className="space-y-8">
      {locked && <LockedNotice>Your application is being reviewed, so this step can’t be edited right now.</LockedNotice>}
      {approved && <LockedNotice>Your profile is approved. Changing public details (name, photo, introduction, area) sends it back for review and hides it from tutor listings until it is approved again.</LockedNotice>}

      <section aria-labelledby="photo-h" className="rounded-2xl border border-line bg-white p-6 shadow-card">
        <h2 id="photo-h" className="text-2xl">Profile photo <Visibility kind="public" /></h2>
        <p className="mt-1 text-muted">A clear, recent photo of your face. It appears on your public tutor profile. JPG, PNG or WebP, up to 2 MB.</p>
        <div className="mt-4 flex flex-wrap items-start gap-5">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="Your current profile photo" width={96} height={96} className="h-24 w-24 rounded-full border border-line object-cover" />
          ) : (
            <div aria-hidden="true" className="flex h-24 w-24 items-center justify-center rounded-full bg-tint-strong text-sm text-muted">No photo</div>
          )}
          <div className="min-w-60 flex-1">
            {locked ? <p className="text-muted">Photo changes are paused during review.</p> : (
              <FileUploader id="avatar-file" kind="avatar" bucket={AVATAR_BUCKET} label={avatarUrl ? "Replace photo" : "Choose a photo"}
                accept="image/jpeg,image/png,image/webp" buildPath={(mime, uuid) => avatarPath(userId, mime, uuid)}
                onUploaded={({ path }) => setAvatarAction(path)} />
            )}
          </div>
        </div>
      </section>

      <form action={formAction} onChange={onChange} className="space-y-5 rounded-2xl border border-line bg-white p-6 shadow-card">
        <fieldset disabled={locked} className="space-y-5">
          <legend className="text-2xl">Personal information</legend>
          <TField id="p-name" name="fullName" label={<>Full name <Visibility kind="private" /></>} autoComplete="name" defaultValue={valueFrom(v, "fullName", fullName)} error={fe.fullName} hint="As on your CNIC. Only our team sees this." />
          <TField id="p-display" name="displayName" label={<>Name to show publicly <Visibility kind="public" /></>} defaultValue={valueFrom(v, "displayName", displayName)} error={fe.displayName} hint="You may use your first name and a surname initial if you prefer." />
          <TField id="p-email" name="email" label={<>Email <Visibility kind="private" /></>} type="email" defaultValue={email} required={false} readOnly hint="This is your login email. It can’t be changed here." />
          <TField id="p-phone" name="phone" label={<>Mobile number <Visibility kind="private" /></>} type="tel" autoComplete="tel" defaultValue={valueFrom(v, "phone", phone)} error={fe.phone} hint="Never shown on public pages." />
          <TField id="p-city" name="city" label="City" defaultValue="Lahore" required={false} readOnly hint="We currently serve Lahore only." />
          <SelectField id="p-area" name="area" label={<>Main area in Lahore <Visibility kind="public" /></>} options={areaOptions} defaultValue={valueFrom(v, "area", area)} error={fe.area} placeholder="Choose your area" hint="Shown as a general area only, never your address." />
          <SelectField id="p-gender" name="gender" label={<>Gender (optional) <Visibility kind="private" /></>} options={GENDERS} defaultValue={valueFrom(v, "gender", gender)} error={fe.gender} placeholder="Prefer not to answer" required={false} />
          <TextAreaField id="p-bio" name="bio" label={<>Short professional introduction <Visibility kind="public" /></>} rows={5} maxLength={BIO_MAX} required defaultValue={valueFrom(v, "bio", bio)} error={fe.bio} hint={`50 to ${BIO_MAX} characters. Say who you are and what you teach. Do not include phone numbers or addresses.`} />
        </fieldset>
        {!locked && <SaveBar state={state} />}
      </form>
    </div>
  );
}
