import { useRef, useState } from 'react';
import { Camera, Lock, Pencil } from 'lucide-react';
import { useApp } from '../lib/state';
import chevron from '../assets/brand/chevron.svg';
import './profile.css';

const since = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

/** Shrink a picked photo to a 256px square JPEG, small enough to keep on this device. */
function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const c = document.createElement('canvas');
      c.width = c.height = size;
      c.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('not an image'));
    };
    img.src = url;
  });
}

function Avatar({ photo, name, size }: { photo?: string; name: string; size: 'm' | 'l' }) {
  return (
    <span className={`profile-avatar is-${size}`} aria-hidden="true">
      {photo ? <img src={photo} alt="" /> : name ? name.charAt(0).toUpperCase() : <Camera size={size === 'l' ? 30 : 24} strokeWidth={1.6} />}
    </span>
  );
}

/** The top of the menu: your photo, name, email and when you started. Edit opens its own screen. */
export function Profile({ onEdit }: { onEdit: () => void }) {
  const { state } = useApp();
  const name = state.profileName?.trim() ?? '';
  const email = state.profileEmail?.trim() ?? '';
  return (
    <section className="profile" aria-label="Your profile">
      <Avatar photo={state.profilePhoto} name={name} size="m" />
      <div className="profile-who">
        <p className={`profile-name${name ? '' : ' is-empty'}`}>{name || 'Your name'}</p>
        {email && <p className="profile-email">{email}</p>}
        {since(state.installDate) && <p className="profile-since">Curious since {since(state.installDate)}</p>}
      </div>
      <button className="profile-edit" onClick={onEdit}>Edit</button>
    </section>
  );
}

/** Edit profile: its own screen from the menu, back chevron top left, Save top right. */
export function EditProfile({ onBack }: { onBack: () => void }) {
  const { state, dispatch } = useApp();
  const file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(state.profileName ?? '');
  const [photo, setPhoto] = useState(state.profilePhoto);
  const email = state.profileEmail?.trim() ?? '';

  const pick = async (f: File | undefined) => {
    if (!f) return;
    try {
      setPhoto(await shrink(f));
    } catch {
      /* not a picture we can read: keep the old one */
    }
  };
  const save = () => {
    dispatch({ type: 'patch', patch: { profileName: name.trim().slice(0, 40), profilePhoto: photo } });
    onBack();
  };

  return (
    <nav className="menu-page menu-sub" aria-labelledby="edit-h">
      <div className="menu-top">
        <button className="menu-back" onClick={onBack} aria-label="Back without saving">
          <img src={chevron} width={7.33} height={12.83} alt="" />
        </button>
        <h1 id="edit-h" className="menu-title">Edit profile</h1>
        <button className="menu-save" onClick={save}>Save</button>
      </div>

      <div className="edit-photo">
        <button className="edit-photo-btn" onClick={() => file.current?.click()} aria-label={photo ? 'Change your photo' : 'Add a photo'}>
          <Avatar photo={photo} name={name.trim()} size="l" />
          <span className="profile-avatar-badge" aria-hidden="true">
            <Pencil size={14} strokeWidth={2} />
          </span>
        </button>
        <div className="edit-photo-links">
          <button className="edit-link" onClick={() => file.current?.click()}>{photo ? 'Change photo' : 'Add a photo'}</button>
          {photo && (
            <button className="edit-link is-quiet" onClick={() => setPhoto(undefined)}>Remove</button>
          )}
        </div>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      </div>

      <div className="edit-fields">
        <label className="edit-field">
          <span className="edit-label">Name</span>
          <input
            className="edit-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
            placeholder="What should Whim call you?"
            autoComplete="name"
            maxLength={40}
          />
        </label>
        <div className="edit-field is-locked">
          <span className="edit-label">Email</span>
          <span className="edit-locked">
            <span className="edit-locked-value">{email || 'Not linked yet'}</span>
            <Lock size={14} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <span className="edit-hint">Your email is tied to your account, so it can’t be changed here.</span>
        </div>
      </div>
    </nav>
  );
}
