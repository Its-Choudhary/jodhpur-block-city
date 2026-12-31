# Police voices

`game/data/voices.bin` holds every line the police say (see `game/js/coptalk.js`). All voices are made by computer.

- **Control room:** `radio.py` makes each sentence and each name (`names.txt`) as a small piece with [Supertonic 3](https://huggingface.co/Supertone/supertonic-3). The game puts the pieces together.
- **Constables and loudspeaker:** long recordings made with [ElevenLabs](https://elevenlabs.io), cut into single lines by `cut.py`.
- **`pack.py`** puts everything into one file.

A new street, place or car for the radio: add a line to `names.txt`, run `radio.py` for both voices, then `pack.py`. A line without a recording is only shown as text, nothing breaks.
