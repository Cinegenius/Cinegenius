import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {verificationUI, verificationProfile} from './verification-ui-fixture.mjs';

const Profile = (await verificationUI('../app/profile/[slug]/ProfileView.tsx', 'de', {
  '@/components/ReviewsSection': () => React.createElement('section', {'data-test-reviews': ''}),
})).default;
const video = 'https://www.youtube.com/watch?v=abcDEf0_1-2';
const photos = [{url: '/scene.jpg', featured: true}];

for (const mode of ['cover', 'compact', 'portrait']) {
  function view(fields) {
    const profile = {
      ...verificationProfile('camera', false), avatar_url: '/actor.jpg', cover_image_url: '/cover.jpg',
      crew: {profilePresentation: mode}, ...fields,
    };
    return renderToStaticMarkup(React.createElement(Profile, {profile, isOwner: false}));
  }

  test(mode + ': no video or spacer for missing and invalid reels', () => {
    for (const fields of [{}, {video_links: [' ', 'https://example.org/watch?v=foo']}]) {
      assert.doesNotMatch(view(fields), /data-crew-portfolio|data-external-showreel|data-reel-row|<iframe/);
    }
  });

  test(mode + ': photo-only portfolio goes straight to the gallery before reviews', () => {
    const html = view({profile_images: photos});
    assert.match(html, /data-crew-portfolio.*id="portfolio".*data-test-reviews/s);
    assert.doesNotMatch(html, /data-external-showreel|data-reel-row|<iframe/);
  });

  test(mode + ': one play control per distinct video and no initial third-party player', () => {
    const html = view({profile_images: photos, reel_url: video, video_links: ['https://youtu.be/abcDEf0_1-2'],
      profile_links: [{url: video, label: 'Film trailer'}]});
    assert.equal(html.match(/data-reel-row/g)?.length, 1);
    assert.match(html, /data-crew-portfolio.*Film trailer.*id="portfolio".*data-test-reviews/s);
    assert.doesNotMatch(html, /data-crew-links|<iframe/);
  });
}
