/* ---------------- CONFIGURATION - EDIT HERE ----------------
   Replace placeholders below before using on Mainnet.
   For Testnet leave router/test addresses as-is and set ADDRESSES.KRAXON to your token.
*/
const CHAIN_ID_TESTNET = 97;
const CHAIN_ID_MAINNET = 56;
const MAINNET_ROUTER = "0x10ED43C718714eb63d5aA57B78B54704E256024E"; // Pancake v2 mainnet
const TESTNET_ROUTER = "0x9Ac64Cc6e4415144C455BD8E4837Fea55603e5c3"; // Pancake Router testnet

const ADDRESSES = {
  // Replace KRAXON below with your token address on TESTNET. Example WBNB and USDT are testnet addresses.
  KRAXON: "0xREPLACE_WITH_KRAXON_ADDRESS",          // <<--- EDIT
  USDT: "0x78867BbEeF44f2326bF8DDd1941a4439382EF2A7",
  WBNB: "0xae13d989dac2f0debff460ac112a837c89baa7cd"
};

// Optional: staking contract address (if you deploy one)
const STAKING_CONTRACT = "0xREPLACE_WITH_STAKING_CONTRACT_OR_LEAVE_EMPTY";

/* ---------------- END CONFIG ---------------- */

/* Minimal ABIs */
const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)"
];

const ROUTER_ABI = [
  "function getAmountsOut(uint256,address[]) view returns (uint256[])",
  "function swapExactTokensForTokens(uint256,uint256,address[],address,uint256) returns (uint256[])",
  "function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256,uint256,address[],address,uint256)",
  "function swapExactETHForTokens(uint256,address[],address,uint256) payable returns (uint256[])",
  "function swapExactTokensForETHSupportingFeeOnTransferTokens(uint256,uint256,address[],address,uint256)",
  "function addLiquidity(address,address,uint256,uint256,uint256,uint256,address,uint256) returns (uint256,uint256,uint256)",
  "function addLiquidityETH(address,uint256,uint256,uint256,address,uint256) payable returns (uint256,uint256,uint256)"
];

const STAKING_ABI = [
  "function deposit(uint256 amount) public",
  "function withdraw(uint256 amount) public",
  "function claim() public",
  "function pendingReward(address user) view returns (uint256)",
  "function userInfo(address user) view returns (uint256 amount,uint256 rewardDebt)"
];

/* ---------------- STATE ---------------- */
let provider, signer, userAddress, chainId, routerAddress, routerContract, stakingContract;

/* UI refs */
const pages = document.querySelectorAll('.page');
const navButtons = document.querySelectorAll('nav button');
const connectBtn = document.getElementById('connectBtn');
const walletCard = document.getElementById('walletCard');
const addrDiv = document.getElementById('addr');
const netDiv = document.getElementById('network');
const bnbBalDiv = document.getElementById('bnbBalance');

const fromTokenSelect = document.getElementById('fromToken');
const toTokenSelect = document.getElementById('toToken');
const estimateBtn = document.getElementById('estimateBtn');
const estimateResult = document.getElementById('estimateResult');
const swapBtn = document.getElementById('swapBtn');
const approveBtn = document.getElementById('approveBtn');
const swapStatus = document.getElementById('swapStatus');
const amountInput = document.getElementById('amount');
const slippageInput = document.getElementById('slippage');

const liA = document.getElementById('liA');
const liB = document.getElementById('liB');
const addLiquidityBtn = document.getElementById('addLiquidityBtn');
const removeLiquidityBtn = document.getElementById('removeLiquidityBtn');
const liqAmtA = document.getElementById('liqAmtA');
const liqAmtB = document.getElementById('liqAmtB');
const liqStatus = document.getElementById('liqStatus');

const stakeAmount = document.getElementById('stakeAmount');
const stakeBtn = document.getElementById('stakeBtn');
const unstakeBtn = document.getElementById('unstakeBtn');
const claimBtn = document.getElementById('claimBtn');
const stakingInfo = document.getElementById('stakingInfo');

const poolsList = document.getElementById('poolsList');
const dashboardBalances = document.getElementById('dashboardBalances');
const activityLog = document.getElementById('activityLog');

/* simulated UI state */
let activity = [];
let lastStakeInfo = { staked: "0", rewards: "0" };

/* ---------------- UI helpers ---------------- */
function showPage(name){
  pages.forEach(p=>p.style.display='none');
  document.getElementById(name).style.display='block';
  navButtons.forEach(b=>b.classList.toggle('active', b.dataset.page === name));
}
navButtons.forEach(btn=>btn.addEventListener('click',()=>showPage(btn.dataset.page)));
showPage('home');

const TOKENS = ['KRAXON','BNB','USDT'];
function populateTokenSelects(){
  [fromTokenSelect,toTokenSelect,liA,liB].forEach(sel=>{
    sel.innerHTML='';
    TOKENS.forEach(t=>{
      const o=document.createElement('option');
      o.value=t;
      o.textContent=t;
      sel.appendChild(o);
    });
  });
  // default pairs
  fromTokenSelect.value = 'BNB';
  toTokenSelect.value = 'KRAXON';
  liA.value = 'KRAXON';
  liB.value = 'BNB';
}
populateTokenSelects();

/* pools */
function initPools(){
  const pools = [
    {pair:'KRAXON/BNB', tvl:'25,000', apy:'12.5%'},
    {pair:'KRAXON/USDT', tvl:'10,500', apy:'8.2%'},
    {pair:'BNB/USDT', tvl:'50,000', apy:'4.5%'}
  ];
  poolsList.innerHTML = pools.map(p=>`<tr><td>${p.pair}</td><td>${p.tvl}</td><td>${p.apy}</td></tr>`).join('');
}
initPools();

function pushActivity(msg){
  const time = new Date().toLocaleTimeString();
  activity.unshift(`[${time}] ${msg}`);
  if(activity.length>6) activity.pop();
  activityLog.innerText = activity.join('\n');
}

/* connect wallet */
connectBtn.addEventListener('click', async ()=>{
  if(!window.ethereum) return alert('Install MetaMask or compatible wallet');
  try{
    await window.ethereum.request({ method:'eth_requestAccounts' });
    provider = new ethers.providers.Web3Provider(window.ethereum);
    signer = provider.getSigner();
    userAddress = await signer.getAddress();
    const network = await provider.getNetwork();
    chainId = network.chainId;

    netDiv.innerText = `ChainId: ${chainId} • ${ 
      chainId===CHAIN_ID_TESTNET?'BSC Testnet':
      chainId===CHAIN_ID_MAINNET?'BSC Mainnet':'Unknown'
    }`;

    routerAddress = (chainId===CHAIN_ID_MAINNET)?MAINNET_ROUTER:TESTNET_ROUTER;
    routerContract = new ethers.Contract(routerAddress, ROUTER_ABI, provider);

    if (STAKING_CONTRACT && STAKING_CONTRACT.startsWith('0x')) {
      stakingContract = new ethers.Contract(STAKING_CONTRACT, STAKING_ABI, signer);
      refreshStakingInfo();
    }

    walletCard.style.display = 'block';
    addrDiv.innerText = `${userAddress.substring(0,6)}...${userAddress.slice(-4)}`;
    await refreshBalances();
    connectBtn.innerText = 'Connected';
    connectBtn.disabled = true;

    window.ethereum.on('chainChanged', ()=>window.location.reload());
    window.ethereum.on('accountsChanged', ()=>window.location.reload());
  }catch(e){
    console.error(e);
    alert('Wallet connect failed: '+(e.message||e));
  }
});

/* refresh balances */
async function refreshBalances(){
  if(!provider||!userAddress) return;
  try{
    const bal = await provider.getBalance(userAddress);
    const bnbFormatted = ethers.utils.formatEther(bal);
    bnbBalDiv.innerText = `${bnbFormatted} BNB`;
    let kraxonText = '-';
    if(ADDRESSES.KRAXON && ADDRESSES.KRAXON.startsWith('0x')){
      try{
        const token = new ethers.Contract(ADDRESSES.KRAXON, ERC20_ABI, provider);
        const decimals = await token.decimals();
        const tBal = await token.balanceOf(userAddress);
        kraxonText = ethers.utils.formatUnits(tBal,decimals);
      }catch(e){
        console.warn('KRAXON balance error', e);
      }
    }
    dashboardBalances.innerText = `BNB: ${bnbFormatted} • KRAXON: ${kraxonText}`;
  }catch(e){console.error('refresh balances',e);}
}

/* Build path for router */
function buildPath(from,to){
  const addrFrom = (from==='BNB')?ADDRESSES.WBNB:ADDRESSES[from];
  const addrTo = (to==='BNB')?ADDRESSES.WBNB:ADDRESSES[to];
  if(!addrFrom||!addrTo) throw new Error('Token address missing in ADDRESSES');
  if(
    addrFrom.toLowerCase()===ADDRESSES.WBNB.toLowerCase() ||
    addrTo.toLowerCase()===ADDRESSES.WBNB.toLowerCase()
  ){
    return [addrFrom, addrTo];
  } else {
    return [addrFrom, ADDRESSES.WBNB, addrTo];
  }
}

/* Estimate handler */
estimateBtn.addEventListener('click', async ()=>{
  swapStatus.innerText='';
  estimateResult.innerText='Estimating...';
  try{
    if(!routerContract) return alert('Connect wallet first');
    const from = fromTokenSelect.value;
    const to = toTokenSelect.value;
    const amt = amountInput.value;
    if(!amt || parseFloat(amt)<=0) return alert('Enter amount');

    const fromAddr = (from==='BNB')?ADDRESSES.WBNB:ADDRESSES[from];
    const toAddr = (to==='BNB')?ADDRESSES.WBNB:ADDRESSES[to];
    if(!fromAddr||!toAddr) return alert('Token addresses not configured');

    const decimalsFrom = (from==='BNB')?18: await (new ethers.Contract(fromAddr, ERC20_ABI, provider)).decimals();
    const decimalsTo = (to==='BNB')?18: await (new ethers.Contract(toAddr, ERC20_ABI, provider)).decimals();
    const amtWei = ethers.utils.parseUnits(amt.toString(), decimalsFrom);
    const path = buildPath(from,to);
    const amounts = await routerContract.getAmountsOut(amtWei, path);
    const estimatedOut = amounts[amounts.length-1];
    const estHuman = ethers.utils.formatUnits(estimatedOut, decimalsTo);
    estimateResult.innerText = `Estimated output: ${estHuman} ${to} (path length: ${path.length})`;
    swapBtn.disabled = false;
    approveBtn.disabled = (from==='BNB');

    window._lastEstimate = { from, to, amt, decimalsFrom, decimalsTo, amounts, path, estimatedOut };
  }catch(e){
    console.error(e);
    estimateResult.innerText='Estimate failed: '+(e.message||e);
    swapBtn.disabled = true;
  }
});

/* Approve token if needed */
approveBtn.addEventListener('click', async ()=>{
  try{
    if(!signer) return alert('Connect wallet');
    const from = fromTokenSelect.value;
    if(from==='BNB') return;
    const tokenAddr = ADDRESSES[from];
    if(!tokenAddr) return alert('Token address missing');
    const token = new ethers.Contract(tokenAddr, ERC20_ABI, signer);
    const amt = amountInput.value;
    if(!amt || parseFloat(amt)<=0) return alert('Enter amount');
    const decimals = await token.decimals();
    const amtWei = ethers.utils.parseUnits(amt.toString(), decimals);
    swapStatus.innerText = 'Sending approve...';
    const tx = await token.approve(routerAddress, amtWei);
    swapStatus.innerText = `Approve tx sent: ${tx.hash}`;
    await tx.wait();
    swapStatus.innerText = 'Approved ';
    approveBtn.disabled = true;
    pushActivity(`Approved ${amt} ${from}`);
  }catch(e){
    console.error(e);
    alert('Approve failed: '+(e.message||e));
  }
});

/* Swap execution */
swapBtn.addEventListener('click', async ()=>{
  try{
    if(!signer) return alert('Connect wallet');
    if(!window._lastEstimate) return alert('Estimate first');

    const { from, to, decimalsFrom, path, estimatedOut, amt } = window._lastEstimate;
    const amtIn = ethers.utils.parseUnits(amt.toString(), decimalsFrom);

    const slippage = parseFloat(slippageInput.value || '1');
    const factor = Math.floor((100 - slippage) * 1000);
    const amountOutMinBN = estimatedOut.mul(ethers.BigNumber.from(factor))
      .div(ethers.BigNumber.from(100 * 1000));
    const deadline = Math.floor(Date.now()/1000) + 60*10;
    const routerWithSigner = new ethers.Contract(routerAddress, ROUTER_ABI, signer);

    swapStatus.innerText = 'Sending swap transaction...';
    let tx;

    if (from === 'BNB') {
      // BNB -> Token
      tx = await routerWithSigner.swapExactETHForTokens(
        amountOutMinBN,
        path,
        userAddress,
        deadline,
        { value: amtIn }
      );
    } else if (to === 'BNB') {
      // Token -> BNB
      tx = await routerWithSigner.swapExactTokensForETHSupportingFeeOnTransferTokens(
        amtIn,
        amountOutMinBN,
        path,
        userAddress,
        deadline
      );
    } else {
      // Token -> Token
      tx = await routerWithSigner.swapExactTokensForTokensSupportingFeeOnTransferTokens(
        amtIn,
        amountOutMinBN,
        path,
        userAddress,
        deadline
      );
    }

    swapStatus.innerText = `Swap tx sent: ${tx.hash}`;
    await tx.wait();
    swapStatus.innerText = 'Swap completed ';
    pushActivity(`Swapped ${amt} ${from} → ${to}`);
    await refreshBalances();
  }catch(e){
    console.error(e);
    swapStatus.innerText = 'Swap failed: '+(e.message||e);
  }
});

/* --------- LIQUIDITY (simplified: add only) --------- */
addLiquidityBtn.addEventListener('click', async ()=>{
  try{
    if(!signer) return alert('Connect wallet');
    if(!routerAddress) return alert('Connect wallet first');

    const tokenA = liA.value;
    const tokenB = liB.value;
    const amtA = liqAmtA.value;
    const amtB = liqAmtB.value;
    if(tokenA===tokenB) return alert('Select two different tokens');
    if(!amtA || !amtB || parseFloat(amtA)<=0 || parseFloat(amtB)<=0) return alert('Enter amounts');

    const routerWithSigner = new ethers.Contract(routerAddress, ROUTER_ABI, signer);
    const isBNB_A = tokenA === 'BNB';
    const isBNB_B = tokenB === 'BNB';

    if (isBNB_A && isBNB_B) return alert('BNB/BNB pair is not valid');

    liqStatus.innerText = 'Sending addLiquidity transaction...';

    if (isBNB_A || isBNB_B) {
      const tokenSymbol = isBNB_A ? tokenB : tokenA;
      const tokenAddr = ADDRESSES[tokenSymbol];
      if(!tokenAddr) throw new Error('Token address missing');
      const token = new ethers.Contract(tokenAddr, ERC20_ABI, signer);
      const decimalsToken = await token.decimals();
      const amtToken = isBNB_A ? amtB : amtA;
      const amtBNB = isBNB_A ? amtA : amtB;
      const amtTokenWei = ethers.utils.parseUnits(amtToken.toString(), decimalsToken);
      const amtBNWWei = ethers.utils.parseEther(amtBNB.toString());

      // approve token
      const allowance = await token.allowance(userAddress, routerAddress);
      if (allowance.lt(amtTokenWei)) {
        const approveTx = await token.approve(routerAddress, amtTokenWei);
        await approveTx.wait();
      }

      const amountTokenMin = amtTokenWei.mul(95).div(100); // 5% slippage
      const amountBNBMin = amtBNWWei.mul(95).div(100);

      const tx = await routerWithSigner.addLiquidityETH(
        tokenAddr,
        amtTokenWei,
        amountTokenMin,
        amountBNBMin,
        userAddress,
        Math.floor(Date.now()/1000)+600,
        { value: amtBNWWei }
      );
      liqStatus.innerText = `addLiquidityETH tx: ${tx.hash}`;
      await tx.wait();
      liqStatus.innerText = 'Liquidity added ';
    } else {
      const addrA = ADDRESSES[tokenA];
      const addrB = ADDRESSES[tokenB];
      if(!addrA || !addrB) throw new Error('Token address missing');
      const contractA = new ethers.Contract(addrA, ERC20_ABI, signer);
      const contractB = new ethers.Contract(addrB, ERC20_ABI, signer);
      const decA = await contractA.decimals();
      const decB = await contractB.decimals();
      const amtAWei = ethers.utils.parseUnits(amtA.toString(), decA);
      const amtBWei = ethers.utils.parseUnits(amtB.toString(), decB);

      // approvals
      if ((await contractA.allowance(userAddress, routerAddress)).lt(amtAWei)) {
        const txA = await contractA.approve(routerAddress, amtAWei);
        await txA.wait();
      }
      if ((await contractB.allowance(userAddress, routerAddress)).lt(amtBWei)) {
        const txB = await contractB.approve(routerAddress, amtBWei);
        await txB.wait();
      }

      const minA = amtAWei.mul(95).div(100);
      const minB = amtBWei.mul(95).div(100);

      const tx = await routerWithSigner.addLiquidity(
        addrA,
        addrB,
        amtAWei,
        amtBWei,
        minA,
        minB,
        userAddress,
        Math.floor(Date.now()/1000)+600
      );
      liqStatus.innerText = `addLiquidity tx: ${tx.hash}`;
      await tx.wait();
      liqStatus.innerText = 'Liquidity added ';
    }
    pushActivity(`Added liquidity: ${amtA} ${tokenA} + ${amtB} ${tokenB}`);
    await refreshBalances();
  }catch(e){
    console.error(e);
    liqStatus.innerText = 'Add liquidity failed: '+(e.message||e);
  }
});

/* Remove liquidity: placeholder message (needs LP token address & router removeLiquidity calls) */
removeLiquidityBtn.addEventListener('click', ()=>{
  liqStatus.innerText = 'Remove liquidity not implemented in this beta. Integrate LP token + removeLiquidity call.';
});

/* --------- STAKING --------- */
async function refreshStakingInfo(){
  try{
    if(!stakingContract || !userAddress) {
      lastStakeInfo = { staked: "0", rewards: "0" };
      stakingInfo.innerText = `Staked: ${lastStakeInfo.staked} • Rewards: ${lastStakeInfo.rewards}`;
      return;
    }
    const [info, pending] = await Promise.all([
      stakingContract.userInfo(userAddress),
      stakingContract.pendingReward(userAddress)
    ]);
    // Assume KRAXON 18 decimals
    const decimals = 18;
    const staked = ethers.utils.formatUnits(info.amount, decimals);
    const rewards = ethers.utils.formatUnits(pending, decimals);
    lastStakeInfo = { staked, rewards };
    stakingInfo.innerText = `Staked: ${staked} • Rewards: ${rewards}`;
  }catch(e){
    console.error('staking info', e);
  }
}

stakeBtn.addEventListener('click', async ()=>{
  try{
    if(!signer) return alert('Connect wallet');
    if(!STAKING_CONTRACT || !STAKING_CONTRACT.startsWith('0x')) return alert('Staking contract not configured');
    const amt = stakeAmount.value;
    if(!amt || parseFloat(amt)<=0) return alert('Enter amount');
    if(!ADDRESSES.KRAXON || !ADDRESSES.KRAXON.startsWith('0x')) return alert('KRAXON token not configured');

    const token = new ethers.Contract(ADDRESSES.KRAXON, ERC20_ABI, signer);
    const decimals = await token.decimals();
    const amtWei = ethers.utils.parseUnits(amt.toString(), decimals);

    const allowance = await token.allowance(userAddress, STAKING_CONTRACT);
    if (allowance.lt(amtWei)) {
      const approveTx = await token.approve(STAKING_CONTRACT, amtWei);
      await approveTx.wait();
    }

    const tx = await stakingContract.deposit(amtWei);
    stakingInfo.innerText = 'Staking...';
    await tx.wait();
    stakingInfo.innerText = 'Stake completed ';
    pushActivity(`Staked ${amt} KRAXON`);
    await refreshStakingInfo();
  }catch(e){
    console.error(e);
    stakingInfo.innerText = 'Stake failed: '+(e.message||e);
  }
});

unstakeBtn.addEventListener('click', async ()=>{
  try{
    if(!signer) return alert('Connect wallet');
    if(!stakingContract) return alert('Staking contract not configured');
    const amt = stakeAmount.value;
    if(!amt || parseFloat(amt)<=0) return alert('Enter amount');
    // Assume 18 decimals
    const amtWei = ethers.utils.parseUnits(amt.toString(), 18);
    const tx = await stakingContract.withdraw(amtWei);
    stakingInfo.innerText = 'Unstaking...';
    await tx.wait();
    stakingInfo.innerText = 'Unstake completed ';
    pushActivity(`Unstaked ${amt} KRAXON`);
    await refreshStakingInfo();
  }catch(e){
    console.error(e);
    stakingInfo.innerText = 'Unstake failed: '+(e.message||e);
  }
});

claimBtn.addEventListener('click', async ()=>{
  try{
    if(!signer) return alert('Connect wallet');
    if(!stakingContract) return alert('Staking contract not configured');
    const tx = await stakingContract.claim();
    stakingInfo.innerText = 'Claiming...';
    await tx.wait();
    stakingInfo.innerText = 'Rewards claimed ';
    pushActivity('Claimed staking rewards');
    await refreshStakingInfo();
  }catch(e){
    console.error(e);
    stakingInfo.innerText = 'Claim failed: '+(e.message||e);
  }
});