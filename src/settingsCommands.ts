/** Settings the sheep window offers. Each command is the same string the tray menu sends to brain.command. */
export interface SettingOption {
  label: string;
  command: string;
}

export interface SettingSection {
  title: string;
  options: SettingOption[];
}

export const SETTINGS: SettingSection[] = [
  {
    title: "Sound",
    options: [
      { label: "On", command: "sound:on" },
      { label: "Mute", command: "sound:off" },
    ],
  },
  {
    title: "Size",
    options: [
      { label: "Small", command: "scale:0.6" },
      { label: "Normal", command: "scale:1" },
      { label: "Large", command: "scale:1.5" },
    ],
  },
  {
    title: "Wool",
    options: [
      { label: "White", command: "wool:#f4f1ea" },
      { label: "Pink", command: "wool:#f7b6cf" },
      { label: "Blue", command: "wool:#b5d8f7" },
      { label: "Lilac", command: "wool:#d3c2f2" },
      { label: "Black", command: "wool:#2b2b30" },
    ],
  },
  {
    title: "Animal",
    options: [
      { label: "Sheep", command: "animal:sheep" },
      { label: "Duck", command: "animal:duck" },
    ],
  },
];
