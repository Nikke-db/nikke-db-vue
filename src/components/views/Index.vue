<template>
  <div class="body">
    <n-card
      title="Nikke: Database of Victory"
      size="medium"
      :class="checkMobile()"
    >
      <n-p>Last Update: {{ updates[updates.length-1].date }}</n-p>

      <n-alert type="info">
        As of December 29th, 2026 the website is ending the maintenance mode. <br/>
        New CG, character spines and tools will not be added to the website, full stop. <br/> <br/>

        This comes from my own personal wish. <br/>
        As you all know I've stopped playing the game for about 13 months now but continued maintaining the website for the player base, but I just don't want to anymore. The amount of time invested in something I don't enjoy had exceeded a threshold I can't maintain with my personal life, where I just want to enjoy what I do in the little spare time I have after work.

        <br/><br/>

        <n-h2>The Origin</n-h2>
        Nikke-db is a result of a wish in mid-2022, where a handful of old friends and I wanted to catalogue the game onto the nikke wikia/fandom website but due to massive limitations it was decided to go with a full-on dedicated website. <br/>
        The old version of nikke-db is still available at <n-a target="_blank" href="https://nikke-db-legacy.pages.dev">https://nikke-db-legacy.pages.dev</n-a> for the curious minds, this is pretty much the image hoster for the current nikke-db. <br/>
        This decision was made during the first Korean exclusive CBT with just the L2D, then slowly evolved with the second global CBT with more characters, tools, gallery, etc. <br/>
        Extremely early into Nikke-db's existence, everyone else who wanted to work on it just dipped so I pretty much did it all on my own.

        <br/><br/>

        <n-h2>The Purpose</n-h2>
        Nikke-db had two major purposes for me. <br/>
        When it all started, I was in university learning programming, and this project was a major help for me to earn my degree in website-oriented programming. The first website ( the legacy URL ) helped me a ton to learn and understand HTML and JavaScript for the degree, then the full refactor to Vue at the end of 2023 allowed me to improve myself during my internship, which earned me a good job as a result. <br/>
        The second purpose was to give the community unique tools, stuff not available elsewhere to expand what the players can do with the Nikkes while not wasting my time on stuff that already exists. This is why the "Characters" tab with the kits got deleted long ago, because it was an already common feature on multiple websites. <br/>
        I have never sought any monetary gain, always refused gifts, and paid other people from my own pocket to help me fix some sprites ( especially those favorite gifts ), all to seek a complete and useful gallery of CG and spines.

        <br/><br/>

        <n-h2>The "Uniqueness"</n-h2>
        Having the website open source, I kind of wished it'd receive a lot of help improving the content, you know, "why would I code a whole new live2d visualiser website when nikke-db is open source, I'll just go help!" kinda mentality a young developer can have. <br/>
        In the website's lifespan I received two major helpers, with very unique tools of their own. A 3D Chibi visualiser and an AI chatbot. <br/>
        Nikke-db's main purpose was still the L2D and galleries, but at this point there are so many other website offering these tools that I just question myself, should I even keep going? I want my website to offer unique tools, but nothing is unique anymore.

        <br/><br/>

        <n-h2>What next</n-h2>
        The website will not go offline, hosting is free I have no reason to turn it off. <br/>
        The repositories will live but will receive no update. They will not go into archive mode. <br/>
        This might change if I ever get an issue with GitHub, Shift Up, or CloudFlare. <br/>
        I will not answer to any Git issues or discord messages about the website. <br/>
        I will neither sell the website, add ads, nor find someone to maintain the website. <br/>
        I will not share my datamining tools, they are just a private rewrite of public tools anyway. <br/>
        I will still not answer a single question about how to datamine the game.

        <br/><br/>

        <n-h2>Alternative</n-h2>
        If you haven't transitioned to using NKAS, now's the time. This guy Skuqre is truly enjoying what he does and there's no reason to recommend any other website than his. <n-a target="_blank" href="https://nkas.einkk.moe">https://nkas.einkk.moe</n-a>

        <br/><br/>

        <n-h2>Final Thanks</n-h2>

        Thank you to <span class="latest-date">Falzar, Lorax, Dani, Bingle</span> for helping with writing the datamining tools and helping me with occasional questions. <br/>
        Thank you to <span class="latest-date">Skuqre</span>, I always joke about hating competition but nkas is quite frankly much better. Crazy what can be done when truly invested in a project. Oft did I want to steal your ideas but man it was way too much refactoring to be done for little improvement. <br/>
        Thank you to <span class="latest-date">Navistar / avto_nike</span>, one of the maintainers of the Nikke fandom for helping out when I needed. <br/>
        Thank you to <span class="latest-date">Hacker_lyx</span> for the chibi 3d viewer. Very sad that the tool got abandoned but what was done was really impressive. I've tried about 10 times to reboot the project but I just could not figure out how you did it. <br/>
        Thank you to <span class="latest-date">Rhystic1</span> for the AI chatbot. I'm not the biggest AI enjoyer but for those that enjoy talking to their favorite characters it's pretty neat, I've only seen people who used it enjoy it! <br/><br/>
        
        Thank you to my now disbanded union FGVolume. The guild disbanded about one or two months before I quit. I only played because of these fellas, and when half of them quit I just went with the flow to invest myself more in what I enjoyed. <br/><br/>
        
        Thank you to my +/- 600 GitHub Stargazers & 100+ Forks across the two repositories. It wasn't much but seeing those numbers go up gave me small motivations to keep going. <br/><br/>

        And the obligatory thank you to <span class="latest-date">you</span>! For using my website one last time. I did not interact with many of my users in the 4 years of the website ( maybe that's my fault for never having a discord server ), but everyone I met on nikke community's discord was really kind to me!

        <br/><br/>
        <n-h2>Small statistics</n-h2>

        I did not incorporate Google Analytics, so I only have access to what little dataset CloudFlare is providing me. <br/><br/>
        In the past 30 days as of writing this notice, the website transferred over 5.4 terabytes of data! That's insane! I remember being mind blown when the website reached its first terabyte of monthly transfer in 2023, now it quintupled! That's about 70TB for the entire year. With the average spine being 3MB, that's over 1.8 million spines loaded every month. What the hell are you guys doing on there ?! <br/> <br/>

        The top countries by requests are as follow ;
        <n-ul>
          <n-li><span class="latest-date">South Korea</span> with 17 million monthly requests</n-li>
          <n-li><span class="latest-date">United States of America</span> with 9 million monthly requests</n-li>
          <n-li><span class="latest-date">Japan</span> with 6 million monthly requests</n-li>
          <n-li><span class="latest-date">China</span> with 4 million monthly requests</n-li>
          <n-li>Tied: <span class="latest-date">Indonesia, Thailand, Canada</span> with 2 million monthly requests each</n-li>
        </n-ul>

      When I saw this country ladder earlier this year I decided to go for the character translation feature in the live2d visualiser. Not going to lie I have seen absolutely zero feedback on it being used, but I still hope it was useful to someone.

      <br/> <br/>
      So that's it. I won't bother you anymore with rants, Limbus Company trailers and what not. The website will be frozen in place with maybe some updates to the AI tool if Rhystic1 still goes at it, otherwise its a farewell for me, after 4 years of maintenance for Nikke: The Goddess Of Victory. <br/> <br/>

      Merci pour tout, tout le monde.

      </n-alert>
    </n-card>

    <n-card title="Update log:" class="card-spacer updatelog" :class="checkMobile()">
      <n-scrollbar style="height:300px; padding-right: 15px">
        <n-ul>
          <n-li v-for="update in updates.slice().reverse()" :key="update.date">
            <n-text class="naive-underlive" :class="update.date === updates[updates.length-1].date ? 'latest-date' : 'older-date'">{{ update.date }}</n-text>:
            {{ update.update }}
          </n-li>
        </n-ul>
      </n-scrollbar>
      </n-card>
    <n-back-top :visibility-height="0" style="display: none" />
  </div>
</template>

<script lang="ts" setup>
import { onMounted, onBeforeMount, onUnmounted } from 'vue'
import { useMarket } from '@/stores/market'
import bgi from '@/assets/index_bg2.webp'
import updates from '@/utils/json/updateLog.json'
// import indexalt from '@/assets/index-alt.png'

const market = useMarket()

onBeforeMount(() => {
  market.load.beginLoad()
  document.body.classList.add('poli-bg')
})

onMounted(() => {
  setTimeout(() => {
    market.load.endLoad();
    (document.querySelector('.n-back-top') as HTMLElement).click()
  }, 10)
  document.body.style.backgroundImage = 'url(' + bgi + ')'
})

onUnmounted(() => {
  document.body.classList.remove('poli-bg')
  document.body.style.backgroundImage = 'none'
})

const checkMobile = () => {
  return market.globalParams.isMobile ? 'isMobile' : ''
}


</script>

<style lang="less" scoped>
@import '@/utils/style/global_variables.less';

.body {
  padding-top: 45vh;
}

.n-card {
  background-color: @main-dark-theme-transparent;
  width: 50%;
  margin: 0 auto;
}

.card-spacer {
  margin-top: 100px;
}

.isMobile {
  width: 95%;
}

.naive-underlive{
  text-decoration: underline;
}

.latest-date {
  color: @naive-green;
}

.ytb {
  position: relative;
  padding-bottom: 56.25%; /* 16:9 */
  height: 0;

  .ytb-iframe {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
  }
}

.n-h2 {
  margin-bottom: 0;
}

</style>
