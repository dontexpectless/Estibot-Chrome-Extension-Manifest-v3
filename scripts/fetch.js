// Listen for messages from Extension
chrome.extension.onMessage.addListener(function(message,sender,sendResponse){
  switch (message.text){
    case "s": // Success
        setTimeout(function(){$('#exten-info').fadeOut("fast",function(){$(this).removeClass('alert-warning').addClass('alert-success').attr("text-align", "center").text('Your leads are ready! Open a new browser tab and log into your email account. (ex: Gmail.com or Hotmail.com) Next, click on the EstiBot extension icon found near the top right corner of your browser to start sending email.').fadeIn("fast");});},1000);
      break;
    case "f": // Failure
        if(message.data) {
          setTimeout(function(){$('#exten-info').fadeOut("fast",function(){$(this).removeClass('alert-warning').addClass('alert-danger').text('Error: ' + message.data + " Generate a new lead, and try again.").fadeIn("fast");});},1000);
        }else{
          setTimeout(function(){$('#exten-info').fadeOut("fast",function(){$(this).removeClass('alert-warning').addClass('alert-danger').text('Error: Something went wrong. Refresh this page, and try again.').fadeIn("fast");});},1000);
        }
      break;
    default:
  }
  sendResponse({});
});

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

$(function() {
  // Export to Extension click event listener
  var export_click = (function() {
    setTimeout(async function() {
      // console.log("Clicked");
      $('#form_table').prepend($("<div>",{class:"alert alert-warning",id:"exten-info",text:"Please wait while we prepare your listing... Don't close this tab!",style:"display:none;"}));
      var session = $('#ajax_response > a').attr("attr-session");
      // If the user failed to follow the steps correctly
      // console.log(session);
      if(session === undefined || session === null){
        var attempts=0;
        while((session === undefined || session === null) && attempts!=20){
          await sleep(500);
          session = $('#ajax_response > a').attr("attr-session");
          attempts+=1;
        }
        if(session === undefined || session === null){
          return;
        }
      }
      // Send to chrome extension the new session created by the client
      chrome.extension.sendMessage({origin:1,text:"import_mail",session_id:session},function(){});
      // Set up wait message for user.
      $('#ajax_response').fadeOut("slow",function() {
        $('#exten-info').fadeIn("fast",function(){
          $('#btn_export_extension').css("display", "none");
        });
      });
    }, 2000);
  });
  // Add event listener for export to extension
  $('#btn_export_extension').on("click", export_click);
});
