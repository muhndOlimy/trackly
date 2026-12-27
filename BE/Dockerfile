# Build: docker build -t trackly-api .   (run from BE/)
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Directory.Build.props ./
COPY src/Trackly.Api/Trackly.Api.csproj src/Trackly.Api/
RUN dotnet restore src/Trackly.Api/Trackly.Api.csproj
COPY src/ src/
RUN dotnet publish src/Trackly.Api/Trackly.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
ENV ASPNETCORE_HTTP_PORTS=8080 \
    TZ=Africa/Cairo
EXPOSE 8080
COPY --from=build /app ./
USER $APP_UID
ENTRYPOINT ["dotnet", "Trackly.Api.dll"]
