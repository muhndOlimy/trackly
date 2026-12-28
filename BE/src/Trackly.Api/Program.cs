using Trackly.Api.Common;
using Trackly.Api.Data;
using Trackly.Api.Features.Auth;
using Trackly.Api.Features.Health;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddAppCors(builder.Configuration);
builder.Services.AddAppDatabase();
builder.Services.AddAppAuth();

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    // The fallback policy would otherwise hide the dev-only OpenAPI document behind a token.
    app.MapOpenApi().AllowAnonymous();
}

// No HTTPS redirection: Render terminates TLS in front of the container.
// CORS runs first so preflight requests are answered before authentication.
app.UseCors(CorsSetup.PolicyName);
app.UseAuthentication();
app.UseAuthorization();

app.MapHealthEndpoints();
app.MapAuthEndpoints();

app.Run();
