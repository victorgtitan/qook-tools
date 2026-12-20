onExit(()=>{
  for(const job of [...jobs.values()]) job.stop();
  stores.clear();
  qxMonths.clear();
  document.querySelectorAll('.qe-head,.qe-pin,#qm-forecast,#qx-month-run,#qx-orders').forEach(n=>n.remove());
});
});
