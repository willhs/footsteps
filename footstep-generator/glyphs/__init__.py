"""The sign tables and font subsets behind ../script_glyphs.py, one step per module:

    read     the hand-written specs: signs by their Unicode name, "sound=NAME" lists
    check    what a spec must be, and what to say when it is not
    fill     every sound a script is asked for, from the nearest sound it can write, laid out by kind of script
    scripts  the hand-written part: one entry per script, its signs and its font
    write    scriptGlyphs.json and the font subsets

Signs are looked up by their Unicode name, never pasted, so a wrong code point cannot slip in. The rules are those of
docs/research/0031-imagined-names-and-scripts.
"""
