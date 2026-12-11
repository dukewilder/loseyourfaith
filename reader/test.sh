#!/usr/bin/env bash
# Three real replies through the reader. Expect picks 3, 1 and 2, each within a few seconds once warm.
ask(){ curl -s -X POST localhost:8080/read -H 'Content-Type: application/json' -d "$1"; echo; }
ask '{"q":"How sure are you that God is real?","answers":["100 out of 100","About 90","About 75","About 50","Less than 50"],"objections":["I am scared. I want to stop"],"reply":"Am quitee"}'
ask '{"q":"Do you believe in God?","answers":["Yes","No","I do not know"],"reply":"obviously lol"}'
ask '{"q":"Were you ever taught that doubt is a fault?","answers":["Yes","No"],"objections":["These questions are one-sided"],"reply":"nah never heard that"}'
