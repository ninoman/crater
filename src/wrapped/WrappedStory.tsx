import { useMemo } from 'react';
import { useStory } from '../hooks/useStory';
import { useWrappedAudio } from '../hooks/useWrappedAudio';
import { SLIDE_SECONDS } from '../scoring/wrapped/audio';
import type { ShownSlide, WrappedSummary } from '../shared/wrapped';
import { totalBuys } from './format';
import { useSlideImage } from '../hooks/useSlideImage';
import { useSlideVideo } from '../hooks/useSlideVideo';
import { Button, DownloadIcon, Menu, MutedIcon, SoundIcon, Toast } from '../ui';
import { storyTracks, yearCovers } from './shownSlides';
import { EndCard } from './slides/EndCard';
import { Outro } from './slides/Outro';
import { Slide } from './slides/Slide';
import { isLast } from './story';
import { StoryPlayer } from './StoryPlayer';
import { VideoToast } from './VideoToast';
import { NowPlayingLine } from './ui';

const COLLAGE = 12;
// The digger ring and the first slide's crate take more of the year than the collage shows.
const MANY = 20;
/** The end card waits for you; its music plays on a while, then fades out as the ending. */
const END_CARD_MUSIC_MS = 20_000;

/** The slides, the outro collage and the end card, played in the story frame. */
export function WrappedStory({
  summary,
  slides,
  reducedMotion,
}: {
  summary: WrappedSummary;
  slides: ShownSlide[];
  reducedMotion: boolean;
}) {
  const { state, dispatch } = useStory(slides.length + 2);
  // The hook reads one list for its lifetime; this view mounts only after Start, which also
  // unlocks autoplay.
  const tracks = useMemo(() => storyTracks(slides), [slides]);
  const { muted, toggleMute, nowPlaying } = useWrappedAudio({
    tracks,
    index: state.index,
    playing: !state.paused,
    // A slide's track fades out as the slide ends; under reduced motion slides wait for a tap.
    fadeOutBy: isLast(state) ? END_CARD_MUSIC_MS : reducedMotion ? null : SLIDE_SECONDS * 1000,
  });
  const { year } = summary;
  const covers = yearCovers(slides, COLLAGE);
  const many = yearCovers(slides, MANY);
  const records = slides.find((s) => s.kind === 'year-in-records');
  const slide = slides[state.index];
  const content = slide ? (
    <Slide slide={slide} year={year} yearCovers={many} />
  ) : state.index === slides.length ? (
    <Outro year={year} covers={covers} buys={records ? totalBuys(records.buys) : null} />
  ) : (
    <EndCard
      slides={slides}
      covers={covers}
      year={year}
      onReplay={() => dispatch({ type: 'replay' })}
    />
  );
  const image = useSlideImage(year);
  const saving = image.status.state === 'saving';
  const slideName = slide?.kind ?? (state.index === slides.length ? 'collage' : 'end');
  const saveImage = () => {
    dispatch({ type: 'pause', paused: true });
    void image.save(content, slideName);
  };
  const video = useSlideVideo(year);
  const makingVideo = video.status.state === 'preparing' || video.status.state === 'rendering';
  const busy = saving || makingVideo;
  const saveVideo = () => {
    dispatch({ type: 'pause', paused: true });
    void video.save({
      slide: content,
      name: slideName,
      music: nowPlaying,
      overlay: nowPlaying && (
        <NowPlayingLine title={nowPlaying.title} artist={nowPlaying.release.artist} muted={false} />
      ),
      endCard: isLast(state),
    });
  };
  return (
    <main className="wr-page">
      <StoryPlayer
        label={`Crater Wrapped ${year}`}
        state={state}
        dispatch={dispatch}
        reducedMotion={reducedMotion}
        playing={
          nowPlaying && (
            <NowPlayingLine
              title={nowPlaying.title}
              artist={nowPlaying.release.artist}
              muted={muted}
            />
          )
        }
        tools={
          <Button icon aria-label="Mute music" aria-pressed={muted} onClick={toggleMute}>
            {muted ? <MutedIcon /> : <SoundIcon />}
          </Button>
        }
        save={
          <Menu
            hint="Save this slide"
            side="right"
            onOpenChange={(open) => open && dispatch({ type: 'pause', paused: true })}
            items={[
              { label: 'Image', onSelect: saveImage, disabled: saving },
              { label: 'Video', onSelect: saveVideo, disabled: makingVideo },
            ]}
            trigger={
              <Button icon aria-label={busy ? 'Saving…' : 'Save this slide'} aria-busy={busy}>
                <DownloadIcon />
              </Button>
            }
          />
        }
      >
        {content}
      </StoryPlayer>
      {saving && <Toast busy>Saving image…</Toast>}
      {image.status.state === 'error' && (
        <Toast>Couldn't save the image: {image.status.error}</Toast>
      )}
      <VideoToast
        status={video.status}
        onCancel={video.cancel}
        onDismiss={video.dismiss}
        onRetry={saveVideo}
      />
    </main>
  );
}
