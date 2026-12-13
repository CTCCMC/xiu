# The Xiu method

Every rule in the app points to a section here, and every section names the research behind it. A rule
with no source is marked "our choice" so it can be tested later rather than defended.

## 1. What a lesson is

One lesson teaches one character in four steps: its parts, its sound, one memory story, then the words
and sentences it appears in. Parts come before the whole and sounds before the character, so nothing is
introduced that the learner has not met (Hanzi Hero teaches each character's initials, finals and tones
first, and its components before the character itself; Taft & Chung 1999 found that teaching radicals
helps learners of Chinese as a second language).

The lesson ends by putting the character into review. Nothing counts as learned until the learner has
recalled it at least once from memory.

## 2. How many new characters a day

- Default 10, chosen from 5, 10, 15 or 20 on Tôi. Free accounts are capped at 5 (plus ad unlocks).
- Why a daily number and not a bigger lesson: working memory holds about four chunks at once (Cowan
  2001). New characters are introduced one at a time and each goes into review before the next one,
  so the learner never holds more than one new thing at a time.
- Why 10: each new card costs review time later. At 90% retention a card comes back about five times in
  its first month, so after a month the daily load settles at roughly 5 x the new count: 50 reviews a day
  at 10, about 10 to 15 minutes. That is the main cost the setting controls, and the app shows it
  next to the choice. (The 5x figure is our estimate from FSRS default parameters; we will replace it with
  each learner's real numbers once there is data.)
- The advice shown: steady beats big. If reviews pile up, lower the new count first, never skip reviews.
  Spacing works only when the spaced reviews actually happen (Cepeda et al. 2006, a review of 317
  experiments on distributed practice).

## 3. Review: the learner recalls, the app grades

### Recall, never re-read
Every review asks the learner to produce the answer: pinyin with tone, the Hán Việt reading, or the
meaning. Recalling an answer strengthens memory far more than reading it again (the testing effect,
Roediger & Karpicke 2006). Effortful recall is also a "desirable difficulty" (Bjork 1994): harder at the
time, but it lasts longer.

### One more try before the answer
A wrong answer gets one more try before the answer is shown. A second attempt that succeeds is still a
real recall from memory, and the learner gets that benefit. After two misses the answer is shown, because
repeated failure with no feedback stops helping.

### The grade is decided by the app
The learner used to choose Quên / Khó / Được / Dễ. People judge their own memory poorly, and the app
already knows what happened, so Xiu now grades:

| What happened | Grade |
|---|---|
| Wrong twice, or "Xem đáp án" | Quên |
| Right on the second try | Khó |
| Right after using the hint | Khó |
| Right syllable, wrong tone at some point | Khó |
| Right first try, but much slower than usual for this learner | Khó |
| Right first try | Được |
| Right first try, much faster than usual, card already in review | Dễ |

- **Speed is compared with the learner's own usual speed**, the median of their last 200 correct
  answers in the same mode. Typing pinyin takes longer than typing a meaning, and people type at
  different speeds, so a fixed number of seconds would be wrong for most people. Response time carries
  real information about memory strength: Mettler, Massey & Kellman (2016) built a schedule from
  accuracy plus response time (ARTS) and it beat fixed schedules. "Much slower" = over 1.8x the usual time
  and at least 6 seconds over it; "much faster" = under 0.7x. Until a learner has 10 correct answers in a
  mode, 6 seconds is used as their usual time. (Thresholds are our choice, to be tuned.)
- **Dễ only for a card already in review**: a fast answer in the first days still comes from short-term
  memory, and grading it Dễ would push the next review too far away.
- **Time since the last review** is handled by the scheduler, not by the grade. FSRS (below) already
  treats a correct answer after a long gap as a bigger gain than one after a short gap, so the grade only
  has to say how the recall went.
- The grade is shown with its reason and the next review date. The learner can change it in one tap, and
  that choice is saved like any other grade.

### Scheduling
Reviews are scheduled with FSRS (Free Spaced Repetition Scheduler; Ye, Su & Cao, KDD 2022; Su et al.,
IEEE TKDE 2023), set to 90% retention, the level FSRS recommends as the best trade-off between reviews
and forgetting. FSRS models each card's stability and difficulty from the full review history, and it
is evaluated on a large public benchmark of real Anki reviews (open-spaced-repetition/srs-benchmark),
where it predicts forgetting better than the older SM-2 schedule most apps use. In a later version we
can fit FSRS parameters to each learner once they have enough reviews (FSRS supports this).

## 4. Memory stories

### What a story must hold
One story holds everything about a character at once: who (the sound's first letter), where (the rest
of the sound), which part of the place (the tone), the parts of the character as objects, and the
meaning as what happens. This is the method of loci and dual coding together: a picture plus words is
remembered better than either alone (Paivio 1986; for Chinese characters, Kuo & Hooper 2004 and Chang
et al. 2022). Mandarin Blueprint's Hanzi Movie Method and Hanzi Hero work this way: people for initials,
places for finals, rooms for tones, objects for components, and the action for the meaning.

### Why the current stories feel silly
Today the sound scene ("Quýt ở trên bờ đê") holds only the sound. It does not mention the meaning or the
parts, so it reads as a random sentence and teaches nothing about 七 except how to say it. The people are
fruit names, which nobody can picture as a person.

### Whose story works best
Learners who make their own memory story remember more than learners given one (Kuo & Hooper 2004, 92
learners, five groups; Wang & Thomas 1992 found that the gain from a supplied mnemonic did not last).
So Xiu should:
1. teach the system first (the people, places and tone positions), in a short intro course;
2. let each learner choose the people for the sound groups (someone they know, or a character from a
   list Xiu suggests);
3. show Xiu's story for each character as a model, with one tap to write their own;
4. later, rank community stories by how well they actually help (the reviews of people who used them),
   not only by likes.

## 5. Sounds and tones

- Vietnamese learners already have six tones, so the four Mandarin tones are taught by comparing them
  with Vietnamese tones they already know, then trained by ear. High-variability listening training
  (many voices, minimal pairs) improves tone perception in adults (Wang, Spence, Jongman & Sereno 1999).
- The sound plays by itself whenever the sound is being taught (step 2 of a lesson) and after every
  review answer, so the sound is always tied to the character.
- A recorded native voice will replace the browser voice.

## 6. Hán Việt

About 60% of Vietnamese words are commonly estimated to be Sino-Vietnamese, so most characters arrive with a reading the learner
half-knows. Each word is labelled by how much that reading helps: Đoán ra ngay, Gần nghĩa, Coi chừng bẫy,
Học như từ mới. Cognates are learned faster than unrelated words, and false friends need a warning
(Hán Việt is not a shortcut for every word).

## 7. What we measure to check this works

- Retention: share of reviews answered correctly, against the 90% target.
- Daily load: reviews per day against the estimate in section 2.
- Grade disagreement: how often learners change Xiu's grade, and in which direction. If people often
  move Được to Khó, the speed thresholds are too loose.
- Story use: retention of characters with the learner's own story vs. Xiu's story vs. none.

## Sources

- Bjork, R. A. (1994). Memory and metamemory considerations in the training of human beings.
- Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal
  recall tasks: A review and quantitative synthesis. Psychological Bulletin, 132(3).
- Chang, L.-Y., Tang, Y.-Y., Lee, C.-Y., & Chen, H.-C. (2022). The effect of visual mnemonics and the
  presentation of character pairs on learning visually similar characters. Frontiers in Psychology, 13.
- Cowan, N. (2001). The magical number 4 in short-term memory. Behavioral and Brain Sciences, 24(1).
- Kuo, M.-L. A., & Hooper, S. (2004). The effects of visual and verbal coding mnemonics on learning
  Chinese characters in computer-based instruction. ETR&D, 52(3), 23-38.
- Mettler, E., Massey, C. M., & Kellman, P. J. (2016). A comparison of adaptive and fixed schedules of
  practice. Journal of Experimental Psychology: General, 145(7), 897-917.
- Paivio, A. (1986). Mental representations: A dual coding approach.
- Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning. Psychological Science, 17(3).
- Su, J., Ye, J., Nie, L., Cao, Y., & Chen, Y. (2023). Optimizing spaced repetition schedule by
  capturing the dynamics of memory. IEEE TKDE.
- Taft, M., & Chung, K. (1999). Using radicals in teaching Chinese characters to second language
  learners. Psychologia, 42.
- Wang, A. Y., & Thomas, M. H. (1992). The effect of imagery-based mnemonics on the long-term
  retention of Chinese characters. Language Learning, 42.
- Wang, Y., Spence, M. M., Jongman, A., & Sereno, J. A. (1999). Training American listeners to perceive
  Mandarin tones. JASA, 106(6).
- Ye, J., Su, J., & Cao, Y. (2022). A stochastic shortest path algorithm for optimizing spaced
  repetition scheduling. KDD 2022.
- Mandarin Blueprint, "The Hanzi Movie Method"; Hanzi Hero, "Mnemonic system for learning Chinese
  characters" (method descriptions, not research).
