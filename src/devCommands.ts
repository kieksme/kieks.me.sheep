/** Effects the developer toolbar can trigger. Each command is the same string the tray menu sends to brain.command. */
export interface DevCommand {
  group: string;
  label: string;
  command: string;
}

export const DEV_COMMANDS: DevCommand[] = [
  { group: "Actions", label: "Fart", command: "fart" },
  { group: "Actions", label: "Poop", command: "poop" },
  { group: "Actions", label: "Eat", command: "eat" },
  { group: "Actions", label: "Sleep", command: "sleep" },
  { group: "Actions", label: "Bath", command: "bath" },
  { group: "Actions", label: "Poke", command: "poke" },
  { group: "Actions", label: "Ball", command: "ball" },
  { group: "Flock", label: "Add sheep", command: "add" },
  { group: "Flock", label: "Remove sheep", command: "remove" },
  { group: "Wool", label: "White", command: "wool:#f4f1ea" },
  { group: "Wool", label: "Pink", command: "wool:#f7b6cf" },
  { group: "Wool", label: "Blue", command: "wool:#b5d8f7" },
  { group: "Wool", label: "Lilac", command: "wool:#d3c2f2" },
  { group: "Wool", label: "Black", command: "wool:#2b2b30" },
  { group: "Size", label: "Small", command: "scale:0.6" },
  { group: "Size", label: "Normal", command: "scale:1" },
  { group: "Size", label: "Large", command: "scale:1.5" },
  { group: "Animal", label: "Sheep", command: "animal:sheep" },
  { group: "Animal", label: "Duck", command: "animal:duck" },
  { group: "Sound", label: "Sound on", command: "sound:on" },
  { group: "Sound", label: "Mute", command: "sound:off" },
];
